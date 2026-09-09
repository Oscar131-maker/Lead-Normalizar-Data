import csv
import io
from datetime import date, datetime, time

from fastapi import HTTPException
from openpyxl import load_workbook

# Streaming parsers: instead of loading the whole sheet into a pandas
# DataFrame (which duplicates the entire file in memory at least once),
# we read row-by-row via openpyxl's read-only mode / the csv module and
# hand back a generator. Callers can insert rows in batches as they are
# produced, so peak memory stays proportional to one batch, not the
# whole file — this is what keeps heavy exports (many rows/columns)
# from stalling or crashing the app.


def _stringify(value) -> str:
    if value is None:
        return ""
    if isinstance(value, bool):
        return "TRUE" if value else "FALSE"
    if isinstance(value, datetime):
        return value.isoformat(sep=" ")
    if isinstance(value, (date, time)):
        return value.isoformat()
    if isinstance(value, float):
        return str(int(value)) if value.is_integer() else str(value)
    return str(value).strip()


def _normalize_columns(raw_header: list) -> list[str]:
    columns = []
    for i, cell in enumerate(raw_header):
        label = _stringify(cell)
        columns.append(label if label else f"Columna {i + 1}")
    return columns


def iter_rows_from_upload(filename: str, content: bytes):
    """Returns (columns, row_iterator). `row_iterator` yields one
    {column: value} dict per data row without materializing the full
    table in memory."""
    lower_name = filename.lower()

    if lower_name.endswith(".csv"):
        return _iter_csv(content)
    if lower_name.endswith(".xlsx") or lower_name.endswith(".xls"):
        return _iter_xlsx(content)
    raise HTTPException(status_code=400, detail="Formato no soportado. Sube un archivo .xlsx o .csv.")


def _iter_csv(content: bytes):
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = content.decode("latin-1")

    try:
        dialect = csv.Sniffer().sniff(text[:4096], delimiters=",;\t|")
    except csv.Error:
        dialect = csv.excel

    reader = csv.reader(io.StringIO(text), dialect)
    try:
        raw_header = next(reader)
    except StopIteration as exc:
        raise HTTPException(status_code=400, detail="El archivo no contiene filas de datos.") from exc

    columns = _normalize_columns(raw_header)

    def generator():
        for raw_row in reader:
            if not any(cell.strip() for cell in raw_row):
                continue
            yield {
                column: (raw_row[i].strip() if i < len(raw_row) else "")
                for i, column in enumerate(columns)
            }

    return columns, generator()


def _iter_xlsx(content: bytes):
    try:
        workbook = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    except Exception as exc:  # noqa: BLE001 - surface a clean message to the client
        raise HTTPException(
            status_code=400,
            detail=f"No se pudo leer el archivo. Verifica que no esté dañado o protegido. ({exc})",
        ) from exc

    sheet = workbook.active
    row_source = sheet.iter_rows(values_only=True)
    try:
        raw_header = next(row_source)
    except StopIteration as exc:
        workbook.close()
        raise HTTPException(status_code=400, detail="El archivo no contiene filas de datos.") from exc

    columns = _normalize_columns(list(raw_header))

    def generator():
        try:
            for raw_row in row_source:
                if raw_row is None or not any(cell is not None and str(cell).strip() for cell in raw_row):
                    continue
                yield {
                    column: _stringify(raw_row[i] if i < len(raw_row) else None)
                    for i, column in enumerate(columns)
                }
        finally:
            workbook.close()

    return columns, generator()
