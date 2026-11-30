import type { Server } from 'node:http';
export function startServer(root: string, port: number): Promise<{ server: Server; log: { method: string; url: string; body: string }[]; port: number }>;
