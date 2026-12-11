import { useEffect, useState } from 'react';
import type { HealthResponse } from '@monopoly/shared';

export function App() {
  const [serverData, setServerData] = useState<HealthResponse | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data: HealthResponse) => setServerData(data))
      .catch(console.error);
  }, []);

  return (
    <main style={{ fontFamily: 'sans-serif', padding: '2rem' }}>
      <h1>Монополія Онлайн</h1>
      {serverData ? (
        <p>
          Зв&apos;язок із сервером: <strong>{serverData.status}</strong> (
          {serverData.game})
        </p>
      ) : (
        <p>Підключення до сервера...</p>
      )}
    </main>
  );
}
