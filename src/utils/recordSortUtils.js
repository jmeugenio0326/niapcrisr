export function sortRecordsByDate(records) {
  return [...records].sort((a, b) => (
    Number(a.month) - Number(b.month)
    || Number(a.day) - Number(b.day)
    || Number(a.series) - Number(b.series)
  ));
}

export function getLatestRecord(records) {
  return records.reduce((latest, record) => {
    if (!latest) return record;

    const recordTime = Number(record.createdAt) || 0;
    const latestTime = Number(latest.createdAt) || 0;
    if (recordTime !== latestTime) return recordTime > latestTime ? record : latest;
    return String(record.id || "") > String(latest.id || "") ? record : latest;
  }, null);
}
