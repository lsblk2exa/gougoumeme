#!/bin/sh
# memes-app : ports 3000 (app, via Docker) et 9000 (hook) accessibles seulement
# depuis Caddy (IP_LOCALE), Hermes (IP_LOCALE) et la machine elle-même.
set -eu
ALLOW="IP_LOCALE IP_LOCALE 127.0.0.1"

# hook python (écoute sur l'hôte) -> chaîne INPUT
iptables -N MEMES-IN 2>/dev/null || iptables -F MEMES-IN
for ip in $ALLOW; do iptables -A MEMES-IN -s "$ip" -j RETURN; done
iptables -A MEMES-IN -j DROP
iptables -C INPUT -p tcp --dport 9000 -j MEMES-IN 2>/dev/null || iptables -I INPUT -p tcp --dport 9000 -j MEMES-IN

# app dans Docker -> chaîne DOCKER-USER (le trafic publié par Docker ne passe pas par INPUT)
iptables -N DOCKER-USER 2>/dev/null || true
iptables -N MEMES-DOCKER 2>/dev/null || iptables -F MEMES-DOCKER
iptables -A MEMES-DOCKER -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN
for ip in $ALLOW; do iptables -A MEMES-DOCKER -s "$ip" -j RETURN; done
iptables -A MEMES-DOCKER -i eth0 -p tcp -m conntrack --ctorigdstport 3000 -j DROP
iptables -C DOCKER-USER -j MEMES-DOCKER 2>/dev/null || iptables -I DOCKER-USER -j MEMES-DOCKER
echo "pare-feu memes appliqué"
