// Chạy MongoDB với dữ liệu nằm trong thư mục dự án (.local/db).
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const dbPath = path.join(import.meta.dirname, '..', '.local', 'db');
mkdirSync(dbPath, { recursive: true });

const mongod = spawn(
  process.env.MONGOD_PATH || 'mongod',
  ['--dbpath', dbPath, '--bind_ip', '127.0.0.1', '--port', '27017', '--quiet'],
  { stdio: ['ignore', 'ignore', 'inherit'] },
);

mongod.on('spawn', () => console.log(`MongoDB: cổng 27017, dữ liệu ở ${dbPath}`));
mongod.on('error', (err) => {
  console.error(`Không chạy được mongod: ${err.message}`);
  process.exit(1);
});
mongod.on('exit', (code) => {
  if (code) console.error(`MongoDB dừng với mã ${code}. Cổng 27017 có đang bị chiếm không?`);
  process.exit(code ?? 0);
});
