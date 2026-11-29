export const GOOGLE_APPS_SCRIPT_CODE = `/**
 * SiteFleet TUV Monitor — Google Apps Script Backend (Code.gs)
 * ------------------------------------------------------------
 * Supports full GET (all workbook tabs & rows) and POST (add, update, delete, bulkImport)
 * for "(01) EQUIPMENT DETAIL LIST_032349.xlsx" imported into Google Sheets.
 *
 * SETUP:
 * 1. Open your Google Sheet -> Extensions -> Apps Script
 * 2. Replace all code in Code.gs with this script and Save (Ctrl+S)
 * 3. Click Deploy -> New deployment -> Type: Web app
 * 4. Execute as: "Me" | Who has access: "Anyone"
 * 5. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 *    and paste it into the App's Google Sheets Settings modal.
 */

var STANDARD_HEADERS = [
  'ID',
  'SR',
  'EQUIPMENT TYPE',
  'PLATE / SERIAL NO',
  'OPERATOR NAME',
  'CONTACT NUMBER',
  'OPERATOR ID / IQAMA',
  'DRIVING LICENCE EXPIRY',
  'EQUIPMENT TUV EXPIRY',
  'OPERATOR TUV EXPIRY',
  'PRV / STICKER EXPIRY',
  'LOCATION',
  'SHIFT',
  'NATIONALITY',
  'BRAND',
  'MODEL',
  'REMARKS',
  'UPDATED AT'
];

var HEADER_SYNONYMS = {
  id: ['id', '_id', 'record id', 'row id'],
  sr: ['sr', 'sr.', 'sr no', 's/n', 's.no', 'sno', 'item', 'item no', 'no', 'no.', 'sl no', 'serial item'],
  equipmentType: ['equipment type', 'equipment', 'equipment name', 'description', 'type of equipment', 'machinery', 'type', 'category', 'designation', 'position'],
  plateNo: ['plate / serial no', 'plate / serial (chassis) no', 'plate no', 'plate', 'serial no', 'chassis no', 'chassis', 'plate/serial', 'reg no', 'registration', 'asset no', 'code', 'eq no', 'door no', 'fleet no'],
  operatorName: ['operator name', 'operator', 'driver name', 'driver', 'rigger name', 'rigger', 'name', 'employee name'],
  contactNumber: ['contact number', 'contact no', 'contact', 'mobile', 'mobile no', 'phone', 'phone no', 'tel', 'cell'],
  operatorId: ['operator id / iqama', 'operator id / iqama no', 'iqama', 'iqama no', 'id no', 'operator id', 'badge no', 'emp id', 'national id'],
  drivingLicenceExpiry: ['driving licence expiry', 'driving licence expiration date', 'driving license', 'licence expiry', 'license expiry', 'dl expiry', 'driving lic', 'lic exp'],
  equipmentTuvExpiry: ['equipment tuv expiry', 'equipment tuv / sticker expiration date', 'equipment tuv', 'eq tuv', 'tuv expiry', 'tuv expiration', 'sticker expiry', 'third party', '3rd party', 'inspection expiry'],
  operatorTuvExpiry: ['operator tuv expiry', 'operator tuv certificate expiration date', 'operator tuv', 'op tuv', 'operator cert', 'certificate expiry', 'rigger cert', 'competency expiry'],
  prvStickerExpiry: ['prv / sticker expiry', 'prv expiry', 'prv', 'site sticker', 'gate pass', 'aramco sticker', 'sticker exp'],
  location: ['location', 'area', 'site', 'zone', 'yard', 'work area', 'section'],
  shift: ['shift', 'day/night', 'duty'],
  nationality: ['nationality', 'nat', 'country'],
  brand: ['brand', 'make', 'manufacturer'],
  model: ['model', 'model year', 'year'],
  remarks: ['remarks', 'remark', 'notes', 'comment', 'comments', 'status']
};

function doGet(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var targetSheetName = e && e.parameter && e.parameter.sheet ? String(e.parameter.sheet) : null;
    var sheets = ss.getSheets();
    var resultSheets = {};
    var sheetNames = [];

    for (var i = 0; i < sheets.length; i++) {
      var sheet = sheets[i];
      var name = sheet.getName();
      if (targetSheetName && name !== targetSheetName) continue;
      sheetNames.push(name);
      resultSheets[name] = readSheetRecords_(sheet);
    }

    return jsonResponse_({
      ok: true,
      spreadsheetName: ss.getName(),
      sheetNames: sheetNames,
      sheets: resultSheets,
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var payload = JSON.parse(rawBody);
    var action = payload.action;
    var sheetName = payload.sheetName;

    if (!sheetName) {
      return jsonResponse_({ ok: false, error: 'Missing sheetName in request body.' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = getOrCreateSheet_(ss, sheetName);

    if (action === 'add') {
      var added = addRecord_(sheet, payload.record || {});
      return jsonResponse_({ ok: true, action: 'add', sheetName: sheetName, record: added });
    }

    if (action === 'update') {
      var updated = updateRecord_(sheet, payload.record || {});
      return jsonResponse_({ ok: true, action: 'update', sheetName: sheetName, record: updated });
    }

    if (action === 'delete') {
      var deleted = deleteRecord_(sheet, payload.id, payload.sr, payload.plateNo);
      return jsonResponse_({ ok: true, action: 'delete', sheetName: sheetName, deleted: deleted });
    }

    if (action === 'bulkImport') {
      var mode = payload.mode || 'replace'; // 'replace' | 'merge'
      var count = bulkImportRecords_(sheet, payload.records || [], mode);
      return jsonResponse_({ ok: true, action: 'bulkImport', sheetName: sheetName, count: count });
    }

    return jsonResponse_({ ok: false, error: 'Unsupported action: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function normalizeHeader_(val) {
  return String(val || '')
    .toLowerCase()
    .replace(/[\\r\\n]+/g, ' ')
    .replace(/\\s+/g, ' ')
    .trim();
}

function detectHeaderRow_(values) {
  var maxScan = Math.min(values.length, 8);
  var bestRowIdx = 0;
  var bestScore = -1;

  for (var r = 0; r < maxScan; r++) {
    var score = 0;
    var row = values[r];
    for (var c = 0; c < row.length; c++) {
      var cell = normalizeHeader_(row[c]);
      if (!cell) continue;
      if (matchFieldKey_(cell)) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      bestRowIdx = r;
    }
  }
  return bestScore >= 2 ? bestRowIdx : 0;
}

function matchFieldKey_(normalizedHeader) {
  var keys = Object.keys(HEADER_SYNONYMS);
  for (var k = 0; k < keys.length; k++) {
    var key = keys[k];
    var syns = HEADER_SYNONYMS[key];
    for (var s = 0; s < syns.length; s++) {
      if (normalizedHeader === syns[s] || normalizedHeader.indexOf(syns[s]) !== -1) {
        return key;
      }
    }
  }
  return null;
}

function formatCellValue_(val) {
  if (val === null || val === undefined) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'dd-MMM-yyyy');
  }
  return String(val).trim();
}

function readSheetRecords_(sheet) {
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];

  var values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var headerRowIdx = detectHeaderRow_(values);
  var headers = values[headerRowIdx];

  var colMap = {};
  for (var c = 0; c < headers.length; c++) {
    var fieldKey = matchFieldKey_(normalizeHeader_(headers[c]));
    if (fieldKey && colMap[fieldKey] === undefined) {
      colMap[fieldKey] = c;
    }
  }

  var records = [];
  var sheetSlug = sheet.getName().replace(/[^a-zA-Z0-9]/g, '').slice(0, 12);

  for (var r = headerRowIdx + 1; r < values.length; r++) {
    var row = values[r];
    var nonEmpty = false;
    for (var j = 0; j < row.length; j++) {
      if (String(row[j] || '').trim() !== '') {
        nonEmpty = true;
        break;
      }
    }
    if (!nonEmpty) continue;

    var getVal = function (key) {
      return colMap[key] !== undefined ? formatCellValue_(row[colMap[key]]) : '';
    };

    var rec = {
      id: getVal('id') || (sheetSlug + '-r' + (r + 1)),
      sr: getVal('sr') || String(records.length + 1),
      equipmentType: getVal('equipmentType'),
      plateNo: getVal('plateNo'),
      operatorName: getVal('operatorName'),
      contactNumber: getVal('contactNumber'),
      operatorId: getVal('operatorId'),
      drivingLicenceExpiry: getVal('drivingLicenceExpiry'),
      equipmentTuvExpiry: getVal('equipmentTuvExpiry'),
      operatorTuvExpiry: getVal('operatorTuvExpiry'),
      prvStickerExpiry: getVal('prvStickerExpiry'),
      location: getVal('location'),
      shift: getVal('shift'),
      nationality: getVal('nationality'),
      brand: getVal('brand'),
      model: getVal('model'),
      remarks: getVal('remarks')
    };

    if (rec.equipmentType || rec.plateNo || rec.operatorName) {
      records.push(rec);
    }
  }
  return records;
}

function getOrCreateSheet_(ss, sheetName) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    sheet.getRange(1, 1, 1, STANDARD_HEADERS.length).setValues([STANDARD_HEADERS]);
    sheet.setFrozenRows(1);
  } else if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, STANDARD_HEADERS.length).setValues([STANDARD_HEADERS]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getColumnMapForWrite_(sheet) {
  var lastRow = Math.max(sheet.getLastRow(), 1);
  var lastCol = Math.max(sheet.getLastColumn(), 1);
  var scanRows = Math.min(lastRow, 8);
  var values = sheet.getRange(1, 1, scanRows, lastCol).getValues();
  var headerRowIdx = detectHeaderRow_(values);
  var headers = values[headerRowIdx];

  var colMap = {};
  for (var c = 0; c < headers.length; c++) {
    var key = matchFieldKey_(normalizeHeader_(headers[c]));
    if (key && colMap[key] === undefined) {
      colMap[key] = c + 1; // 1-indexed
    }
  }
  return { headerRow: headerRowIdx + 1, colMap: colMap, totalCols: headers.length };
}

function recordToRowArray_(record, colMap, totalCols) {
  var row = [];
  for (var i = 0; i < totalCols; i++) row.push('');

  var fields = [
    'id', 'sr', 'equipmentType', 'plateNo', 'operatorName', 'contactNumber',
    'operatorId', 'drivingLicenceExpiry', 'equipmentTuvExpiry', 'operatorTuvExpiry',
    'prvStickerExpiry', 'location', 'shift', 'nationality', 'brand', 'model', 'remarks'
  ];

  for (var f = 0; f < fields.length; f++) {
    var key = fields[f];
    if (colMap[key]) {
      row[colMap[key] - 1] = record[key] || '';
    }
  }
  return row;
}

function addRecord_(sheet, record) {
  var meta = getColumnMapForWrite_(sheet);
  if (!record.id) record.id = 'eq-' + new Date().getTime();
  var row = recordToRowArray_(record, meta.colMap, meta.totalCols);
  sheet.appendRow(row);
  return record;
}

function findMatchingRowIndex_(sheet, meta, id, sr, plateNo) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= meta.headerRow) return -1;

  var values = sheet.getRange(meta.headerRow + 1, 1, lastRow - meta.headerRow, meta.totalCols).getValues();
  var sheetSlug = sheet.getName().replace(/[^a-zA-Z0-9]/g, '').slice(0, 12);

  for (var i = 0; i < values.length; i++) {
    var sheetRowNumber = meta.headerRow + 1 + i;
    var row = values[i];
    var rowId = meta.colMap.id ? String(row[meta.colMap.id - 1] || '').trim() : (sheetSlug + '-r' + sheetRowNumber);
    var rowSr = meta.colMap.sr ? String(row[meta.colMap.sr - 1] || '').trim() : '';
    var rowPlate = meta.colMap.plateNo ? String(row[meta.colMap.plateNo - 1] || '').trim() : '';

    if (id && rowId === String(id)) return sheetRowNumber;
    if (plateNo && rowPlate && rowPlate.toLowerCase() === String(plateNo).toLowerCase() && (!sr || rowSr === String(sr))) {
      return sheetRowNumber;
    }
  }
  return -1;
}

function updateRecord_(sheet, record) {
  var meta = getColumnMapForWrite_(sheet);
  var targetRow = findMatchingRowIndex_(sheet, meta, record.id, record.sr, record.plateNo);

  if (targetRow === -1) {
    return addRecord_(sheet, record);
  }

  var existing = sheet.getRange(targetRow, 1, 1, meta.totalCols).getValues()[0];
  var fields = [
    'id', 'sr', 'equipmentType', 'plateNo', 'operatorName', 'contactNumber',
    'operatorId', 'drivingLicenceExpiry', 'equipmentTuvExpiry', 'operatorTuvExpiry',
    'prvStickerExpiry', 'location', 'shift', 'nationality', 'brand', 'model', 'remarks'
  ];

  for (var f = 0; f < fields.length; f++) {
    var key = fields[f];
    if (meta.colMap[key] && record[key] !== undefined) {
      existing[meta.colMap[key] - 1] = record[key];
    }
  }

  sheet.getRange(targetRow, 1, 1, meta.totalCols).setValues([existing]);
  return record;
}

function deleteRecord_(sheet, id, sr, plateNo) {
  var meta = getColumnMapForWrite_(sheet);
  var targetRow = findMatchingRowIndex_(sheet, meta, id, sr, plateNo);
  if (targetRow === -1) return false;
  sheet.deleteRow(targetRow);
  return true;
}

function bulkImportRecords_(sheet, records, mode) {
  if (mode === 'replace') {
    sheet.clearContents();
    sheet.getRange(1, 1, 1, STANDARD_HEADERS.length).setValues([STANDARD_HEADERS]);
    sheet.setFrozenRows(1);
  }

  var meta = getColumnMapForWrite_(sheet);
  if (!records || records.length === 0) return 0;

  var rows = [];
  for (var i = 0; i < records.length; i++) {
    rows.push(recordToRowArray_(records[i], meta.colMap, meta.totalCols));
  }

  var startRow = sheet.getLastRow() + 1;
  sheet.getRange(startRow, 1, rows.length, meta.totalCols).setValues(rows);
  return rows.length;
}
`;
