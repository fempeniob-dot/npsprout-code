import http from 'node:http';
import net from 'node:net';
import { lookup } from 'node:dns/promises';
import ipaddr from 'ipaddr.js';

export function publicAddress(address: string) {
  try { return ipaddr.process(address).range() === 'unicast'; } catch { return false; }
}
export function publicUrl(raw: string) {
  const u = new URL(raw);
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443') || u.hostname === 'localhost' || !u.hostname.includes('.') || (net.isIP(u.hostname.replace(/^\[|\]$/g, '')) && !publicAddress(u.hostname.replace(/^\[|\]$/g, '')))) throw new Error('Only public HTTPS destinations without credentials are allowed.');
  return u;
}
/** Private loopback CONNECT proxy. Pins each outbound socket to a validated public IP;
 * DNS rebinding cannot turn a browser request into access to the app's network. */
export async function publicEgress() {
  const sockets = new Set<net.Socket>();
  const server = http.createServer((_req, res) => { res.writeHead(403); res.end(); });
  server.on('connect', async (req, client, head) => {
    try {
      const u = publicUrl('https://' + req.url);
      if (!req.url?.endsWith(':443')) throw new Error('Port denied');
      const addresses = await lookup(u.hostname, { all: true });
      if (!addresses.length || addresses.some(a => !publicAddress(a.address))) throw new Error('Network denied');
      const ip = addresses.find(a => a.family === 4) || addresses[0];
      const upstream = net.connect({ host: ip.address, port: 443, family: ip.family });
      sockets.add(upstream); upstream.setTimeout(20000, () => upstream.destroy());
      upstream.once('connect', () => { client.write('HTTP/1.1 200 Connection Established\r\n\r\n'); if (head.length) upstream.write(head); client.pipe(upstream); upstream.pipe(client); });
      upstream.on('error', () => client.destroy()); client.on('error', () => upstream.destroy());
      upstream.on('close', () => { sockets.delete(upstream); client.destroy(); }); client.on('close', () => upstream.destroy());
    } catch { client.end('HTTP/1.1 403 Forbidden\r\n\r\n'); }
  });
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const address = server.address() as net.AddressInfo;
  return { server: `http://127.0.0.1:${address.port}`, close: () => { for (const s of sockets) s.destroy(); server.close(); } };
}
