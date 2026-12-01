// У Pages отдельная сборка: данные только mock, обращения к API не выполняются.
export const PAGES_MODE = __PAGES_MODE__;
export const publicAsset = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
