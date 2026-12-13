export const logoutChannel = 'studyflow-session';

function deleteDatabase(name: string) {
  return new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(new Error('IndexedDB'));
    request.onblocked = () => reject(new Error('IndexedDB bloqueado'));
  });
}

export async function clearLocalData(strict = true) {
  localStorage.clear();
  sessionStorage.clear();
  if (localStorage.length || sessionStorage.length) throw new Error('Web Storage');

  if (typeof indexedDB.databases === 'function') {
    const databases = await indexedDB.databases();
    await Promise.all(databases.map(({ name }) => name ? deleteDatabase(name) : Promise.reject(new Error('IndexedDB'))));
    if ((await indexedDB.databases()).length) throw new Error('IndexedDB');
  }

  if ('caches' in window) {
    const isPublic = (key: string) => key === 'studyflow-public-offline-v1';
    const privateCaches = (await caches.keys()).filter(key => !isPublic(key));
    await Promise.all(privateCaches.map(key => caches.delete(key)));
    if ((await caches.keys()).some(key => !isPublic(key))) throw new Error('Cache Storage');
  }
  if (strict && typeof indexedDB.databases !== 'function') throw new Error('Verificação de IndexedDB indisponível');
}
