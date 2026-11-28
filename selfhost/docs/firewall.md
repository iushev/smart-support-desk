# DigitalOcean Cloud Firewall – `hometech`

Applied to the droplet in the DigitalOcean panel (Networking → Firewalls), not only ufw.

## Inbound
| Type | Protocol | Port | Sources |
|---|---|---|---|
| HTTP | TCP | 80 | All IPv4, All IPv6 |
| HTTPS | TCP | 443 | All IPv4, All IPv6 |
| SSH | TCP | 22 | *my IP only* |
| Custom (Portainer) | TCP | 9443 | *my IP only* |

Everything else is denied. Explicitly **not** open:
- `81` – NGINX Proxy Manager admin. Reachable only through an SSH tunnel:
  `ssh -L 8181:127.0.0.1:81 deploy@<droplet>` → http://localhost:8181
- `8000` – Portainer edge-agent tunnel (not used).
- `5432` (Postgres) and `5678` (n8n) are not published by Docker at all.

## Outbound
All TCP/UDP (OpenAI, Gmail, GHCR, apt).

## Check from outside
```bash
for p in 22 80 81 443 5432 5678 8000 9443; do nc -z -G 4 <droplet-ip> $p && echo "$p open" || echo "$p closed"; done
```
From a non-allowed IP only 80 and 443 may be open.
