import { parseFlexibleDate } from '../utils/dateUtils.js';
import { HttpError } from '../utils/httpError.js';
import { ensureUniqueKey, toFieldKey } from '../utils/slugUtils.js';
import {
  defaultQuickDeltasForField,
  extractEntryValue,
  inferDayStatusFromReason,
  parseBoolInput,
  parseFieldInput,
  parseNumberInput
} from '../utils/valueParser.js';

export function parseCsvText(csvText) {
  const rows = [];
  let currentRow = [];
  let currentField = '';
  let insideQuotes = false;
  const cleanText = String(csvText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < cleanText.length; i += 1) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentField += '"';
        i += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (char === '\n' && !insideQuotes) {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }

  if (currentField !== '' || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell !== '')) {
      rows.push(currentRow);
    }
  }

  if (rows.length === 0) return { headers: [], records: [] };
  const headers = rows[0].map((header) => header.trim());
  const records = rows.slice(1).map((row) => {
    const record = {};
    headers.forEach((header, idx) => {
      record[header] = row[idx] ?? '';
    });
    return record;
  });

  return { headers, records };
}

export function neutralizeSpreadsheetFormula(value) {
  const str = String(value ?? '');
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

function escapeCsvCell(value, isText = true) {
  const prepared = isText ? neutralizeSpreadsheetFormula(value) : String(value ?? '');
  if (/[",\n]/.test(prepared)) {
    return `"${prepared.replace(/"/g, '""')}"`;
  }
  return prepared;
}

export function serializeLogsToCsv(fields, rows) {
  const headers = ['Date', 'Status', ...fields.map((f) => f.label), 'Reason'];
  const lines = [headers.map((h) => escapeCsvCell(h, true)).join(',')];

  for (const row of rows) {
    const cells = [
      escapeCsvCell(row.log_date, false),
      escapeCsvCell(row.day_status || 'normal', true),
      ...fields.map((field) => {
        const val = row.values?.[field.field_key];
        if (val === null || val === undefined) return '';
        if (field.field_type === 'boolean') return escapeCsvCell(val ? 'Yes' : 'No', false);
        if (typeof val === 'number') return escapeCsvCell(String(val), true);
        return escapeCsvCell(val, true);
      }),
      escapeCsvCell(row.reason || '', true)
    ];
    lines.push(cells.join(','));
  }

  return lines.join('\n');
}

function detectColumnType(header, sampleValues) {
  const lower = header.toLowerCase();
  if (/^(date|day|logged)/.test(lower)) return 'date';
  if (/^(status|day[_\s]?status)$/.test(lower)) return 'status';
  if (/(reason|note|notes|comment|remarks)/.test(lower)) return 'reason';

  const nonEmpty = sampleValues.map((v) => String(v ?? '').trim()).filter(Boolean);
  if (nonEmpty.length === 0) return 'text';

  const allBool = nonEmpty.every((v) => parseBoolInput(v) !== undefined && !/^\d+$/.test(v));
  if (allBool) return 'boolean';

  const allNum = nonEmpty.every((v) => parseNumberInput(v) !== undefined);
  if (allNum) return 'number';

  return 'text';
}

export function createCsvService({ plannerRepository, fieldRepository, logRepository }) {
  async function exportPlannerCsv(userId, plannerId) {
    const planner = await plannerRepository.findById(userId, plannerId);
    if (!planner) throw new HttpError(404, 'Planner not found.');
    const fields = await fieldRepository.listByPlanner(userId, plannerId);
    const dayLogs = await logRepository.listDayLogs(userId, plannerId);
    const entries = await logRepository.listEntries(userId, plannerId);

    const fieldMap = new Map(fields.map((f) => [f.id, f]));
    const valuesByDate = new Map();
    for (const entry of entries) {
      const field = fieldMap.get(entry.field_id);
      if (!field) continue;
      if (!valuesByDate.has(entry.log_date)) valuesByDate.set(entry.log_date, {});
      valuesByDate.get(entry.log_date)[field.field_key] = extractEntryValue(field, entry);
    }

    const rows = dayLogs.map((log) => ({
      log_date: log.log_date,
      day_status: log.day_status,
      reason: log.reason,
      values: valuesByDate.get(log.log_date) || {}
    }));

    return {
      filename: `${planner.slug}-export.csv`,
      csv: serializeLogsToCsv(fields, rows)
    };
  }

  async function previewImport(userId, plannerId, csvText, datePreference = 'dmy') {
    const planner = await plannerRepository.findById(userId, plannerId);
    if (!planner) throw new HttpError(404, 'Planner not found.');
    const fields = await fieldRepository.listByPlanner(userId, plannerId);
    const { headers, records } = parseCsvText(csvText);

    if (headers.length === 0 || records.length === 0) {
      throw new HttpError(400, 'CSV file appears to be empty.');
    }

    const columns = headers.map((header) => {
      const samples = records.map((r) => r[header]);
      const detectedType = detectColumnType(header, samples);
      const lower = header.toLowerCase();
      const normalizedKey = toFieldKey(header);
      const matchedField =
        fields.find((f) => f.label.toLowerCase() === lower) ||
        fields.find((f) => f.field_key === normalizedKey) ||
        fields.find((f) => lower.includes(f.field_key.replace(/_/g, ' '))) ||
        null;

      return {
        header,
        detectedType,
        matchedFieldId: detectedType === 'date' || detectedType === 'reason' || detectedType === 'status' ? null : matchedField?.id || null,
        matchedFieldLabel: matchedField?.label || null,
        suggestedKey: normalizedKey,
        action:
          detectedType === 'date' || detectedType === 'reason' || detectedType === 'status'
            ? detectedType
            : matchedField
              ? 'map'
              : 'create'
      };
    });

    const dateHeader = columns.find((c) => c.detectedType === 'date')?.header || headers[0];
    let validRows = 0;
    for (const rec of records) {
      if (parseFlexibleDate(rec[dateHeader], datePreference)) validRows += 1;
    }

    return {
      totalRows: records.length,
      validDateRows: validRows,
      columns,
      sampleRows: records.slice(0, 6)
    };
  }

  async function commitImport(userId, plannerId, { csvText, columnMappings, datePreference = 'dmy', inferStatus = true }) {
    const planner = await plannerRepository.findById(userId, plannerId);
    if (!planner) throw new HttpError(404, 'Planner not found.');
    const { headers, records } = parseCsvText(csvText);
    if (headers.length === 0 || records.length === 0) {
      throw new HttpError(400, 'CSV file appears to be empty.');
    }

    const dateCol = columnMappings.find((m) => m.action === 'date')?.header;
    if (!dateCol) throw new HttpError(400, 'Please map one column as the Date column.');
    const reasonCol = columnMappings.find((m) => m.action === 'reason')?.header || null;
    const statusCol = columnMappings.find((m) => m.action === 'status')?.header || null;

    return logRepository.withTransaction(async (conn) => {
      const existingFields = await fieldRepository.listByPlanner(userId, plannerId, { includeArchived: true }, conn);
      const existingKeys = new Set(existingFields.map((f) => f.field_key));
      const fieldByHeader = new Map();

      let sortOrder = existingFields.length;
      let newlyCreatedCount = 0;
      for (const mapping of columnMappings) {
        if (mapping.action === 'map' && mapping.fieldId) {
          const found = existingFields.find((f) => f.id === Number(mapping.fieldId));
          if (found) fieldByHeader.set(mapping.header, found);
        } else if (mapping.action === 'create') {
          const fieldType = ['boolean', 'number', 'duration', 'scale', 'select', 'text'].includes(mapping.fieldType)
            ? mapping.fieldType
            : 'text';
          const key = ensureUniqueKey(toFieldKey(mapping.header), existingKeys, '_');
          existingKeys.add(key);
          const created = await fieldRepository.create(
            {
              user_id: userId,
              planner_id: plannerId,
              field_key: key,
              label: mapping.header.slice(0, 120),
              field_type: fieldType,
              unit: mapping.unit || null,
              quick_deltas: fieldType === 'number' || fieldType === 'duration' ? defaultQuickDeltasForField({ field_key: key, field_type: fieldType, unit: mapping.unit }) : null,
              chart_enabled: fieldType !== 'text',
              show_on_today: true,
              sort_order: sortOrder
            },
            conn
          );
          sortOrder += 1;
          newlyCreatedCount += 1;
          fieldByHeader.set(mapping.header, created);
        }
      }

      let importedDays = 0;
      let skippedRows = 0;

      for (const record of records) {
        const isoDate = parseFlexibleDate(record[dateCol], datePreference);
        if (!isoDate) {
          skippedRows += 1;
          continue;
        }

        const reason = reasonCol && record[reasonCol] ? String(record[reasonCol]).trim().slice(0, 500) : null;
        let dayStatus = 'normal';
        if (statusCol && record[statusCol]) {
          const candidate = String(record[statusCol]).trim().toLowerCase();
          if (['normal', 'sick', 'rest', 'travel'].includes(candidate)) dayStatus = candidate;
        } else if (inferStatus && reason) {
          dayStatus = inferDayStatusFromReason(reason);
        }

        const dayLog = await logRepository.upsertDayLog(
          { userId, plannerId, logDate: isoDate, dayStatus, reason, source: 'import' },
          conn
        );

        for (const [header, field] of fieldByHeader.entries()) {
          const rawCell = record[header];
          if (rawCell === undefined || rawCell === '') continue;
          const parsed = parseFieldInput(field, rawCell);
          if (parsed.error || parsed.empty) continue;
          await logRepository.upsertFieldEntry(
            {
              userId,
              plannerId,
              dayLogId: dayLog.id,
              fieldId: field.id,
              logDate: isoDate,
              value_bool: parsed.value_bool,
              value_num: parsed.value_num,
              value_text: parsed.value_text,
              source: 'import'
            },
            conn
          );
        }
        importedDays += 1;
      }

      return { importedDays, skippedRows, createdFields: newlyCreatedCount };
    });
  }

  return {
    exportPlannerCsv,
    previewImport,
    commitImport
  };
}
