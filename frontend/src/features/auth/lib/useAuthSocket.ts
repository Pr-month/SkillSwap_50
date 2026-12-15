import { useEffect } from 'react';
import { io } from 'socket.io-client';

export function useAuthSocket(accessToken: string | undefined): void {
  useEffect(() => {
    if (!accessToken) {
      return;
    }

    const socket = io({
      query: { token: accessToken },
    });

    return () => {
      socket.disconnect();
    };
  }, [accessToken]);
}