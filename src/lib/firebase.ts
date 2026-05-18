import { initializeApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);

// Pin for authentication
export const AUTH_PIN = "hm26#";
export const ADMIN_PIN = "akash365";

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const message = error instanceof Error ? error.message : String(error);
  console.error('Database Error: ', message, operationType, path);
  
  if (message.toLowerCase().includes('permission_denied')) {
    alert('Security Error: Rules are blocking this action.');
  } else if (message.toLowerCase().includes('offline')) {
    alert('Network Error: You appear to be offline.');
  } else {
    alert(`Database Error: ${message}`);
  }
  
  throw new Error(message);
}
