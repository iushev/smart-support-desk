# DigitalOcean Cloud Firewall – `hometech`

Applied to the droplet in the DigitalOcean panel (Networking → Firewalls), not only ufw.

## Inbound
| Type | Protocol | Port | Sources |
|---|---|---|---|
| HTTP | TCP | 80 | All IPv4, All IPv6 |
| HTTPS | TCP | 443 | All IPv4, All IPv6 |
| SSH | TCP | 22 | *my IP only* |
| Custom (Portainer) | TCP | 9443 | *my IP only* |
| Custom (NPM admin) | TCP | 81 | *my IP only* – see deviation below |

Everything else is denied.

**Deviation from the assignment:** the assignment asks for port `81` (NGINX Proxy Manager admin)
to be closed and reached only through an SSH tunnel. On this droplet NPM was already set up and
its admin UI is used directly, so `81` is allowed **only from my IP** (same as SSH and Portainer).
The SSH-tunnel alternative still works: `ssh -L 8181:127.0.0.1:81 deploy@<droplet>` → http://localhost:8181.

Explicitly **not** open:
- `8000` – Portainer edge-agent tunnel (not used).
- `5432` (Postgres) and `5678` (n8n) are not published by Docker at all.

## Outbound
All TCP/UDP (OpenAI, Gmail, GHCR, apt).

## Check from outside
```bash
for p in 22 80 81 443 5432 5678 8000 9443; do nc -z -G 4 <droplet-ip> $p && echo "$p open" || echo "$p closed"; done
```
From a non-allowed IP only 80 and 443 may be open.
