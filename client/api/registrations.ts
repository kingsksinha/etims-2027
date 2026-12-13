import contact from './contact.js';

// Keep the legacy URL on the same validation and atomic persistence path.
export default function handler(req: any, res: any) {
  req.query = { ...req.query, resource: 'registrations' };
  return contact(req, res);
}
