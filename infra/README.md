# Infra gougoumeme (Ansible)

Décrit toute l'infra du site. Le **code** du site, lui, est déployé à chaque push
sur `main` par GitHub Actions (jeton OIDC vérifié par le hook sur le serveur app).

| Rôle     | Machine      | Ce qu'il gère |
|----------|--------------|---------------|
| `common` | app + db     | SSH par clé uniquement, mises à jour de sécurité auto |
| `db`     | db           | PostgreSQL, accès SSL réservé au serveur app, rôle + base, sauvegarde nocturne (14 jours) |
| `app`    | app          | Docker, `.env`, docker-compose, hook de déploiement, pare-feu (3000/9000 réservés au proxy) |
| `caddy`  | proxy        | `/etc/caddy/sites/gougoumeme.caddy` importé par le Caddyfile |

## Secrets et IP

Rien de sensible dans ce repo. Le playbook lit, sur la machine qui le lance,
le dossier `~/homelab/memes/` (ou `$MEMES_SECRETS`) :

- `inventory.ini` : les IP des machines (modèle : `inventory.example.ini`)
- `db.pass`, `admin.pass`, `admin.path`

## Utilisation

```sh
cd infra
ansible-playbook site.yml --check --diff   # voir ce qui changerait
ansible-playbook site.yml                  # appliquer
```

Relancer sur une infra à jour doit donner `changed=0`.
