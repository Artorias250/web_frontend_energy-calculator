import { Alert } from 'react-bootstrap';
import type { DataSource } from '../store/appliancesSlice';
import { PAGES_MODE } from '../config';
export function SourceNotice({ source }: { source: DataSource }) {
  if (PAGES_MODE) return <p className="demo-label">Демонстрационный каталог · гостевой режим</p>;
  return source === 'mock' ? <Alert variant="warning" className="source-notice">Сервер недоступен. Просмотр демонстрационных приборов в режиме гостя.</Alert> : null;
}
