# Network Security Recommendations

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│ Internet                                                        │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ↓
┌─────────────────────────────────────────────────────────────────┐
│ Firewall / Cloud Security Group                                │
│ - Block all ports except 80, 443                                │
│ - DDoS protection                                               │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ↓
┌─────────────────────────────────────────────────────────────────┐
│ Reverse Proxy (Nginx/Apache/Cloudflare)                        │
│ - SSL/TLS termination                                           │
│ - Rate limiting                                                 │
│ - WAF (Web Application Firewall)                                │
│ - IP filtering for /admin                                       │
│ - Security headers                                              │
└────────────────────────────┬────────────────────────────────────┘
                             │ (Internal network)
                             ↓
┌─────────────────────────────────────────────────────────────────┐
│ Internal Server (API Command Application)                      │
│ - Next.js on port 3000 (localhost only)                        │
│ - Firewall: Block all inbound except from proxy                │
│ - Egress filtering enabled                                      │
└────────────────────────────┬────────────────────────────────────┘
                             │ (Internal network)
                             ↓
┌─────────────────────────────────────────────────────────────────┐
│ Database (MongoDB)                                              │
│ - Listen on internal IP only                                    │
│ - Authentication required                                       │
│ - Encrypted connections (TLS)                                   │
└─────────────────────────────────────────────────────────────────┘
```

## 1. Firewall Configuration (iptables)

### On the API Command Server

```bash
#!/bin/bash
# Save as: /etc/iptables/api-command-rules.sh

# Flush existing rules
iptables -F
iptables -X
iptables -t nat -F
iptables -t nat -X
iptables -t mangle -F
iptables -t mangle -X

# Set default policies
iptables -P INPUT DROP
iptables -P FORWARD DROP
iptables -P OUTPUT DROP

# Allow loopback
iptables -A INPUT -i lo -j ACCEPT
iptables -A OUTPUT -o lo -j ACCEPT

# Allow established connections
iptables -A INPUT -m state --state ESTABLISHED,RELATED -j ACCEPT
iptables -A OUTPUT -m state --state ESTABLISHED,RELATED -j ACCEPT

# INBOUND RULES

# Allow SSH (adjust IP to your management IP)
iptables -A INPUT -p tcp --dport 22 -s 203.0.113.0/24 -j ACCEPT

# Allow from reverse proxy ONLY (adjust IP to your proxy server)
iptables -A INPUT -p tcp --dport 3000 -s 10.0.1.10 -j ACCEPT  # Nginx server IP

# Block all other inbound
iptables -A INPUT -j DROP

# OUTBOUND RULES (Egress Filtering)

# Allow DNS
iptables -A OUTPUT -p udp --dport 53 -j ACCEPT
iptables -A OUTPUT -p tcp --dport 53 -j ACCEPT

# Allow HTTPS to specific domains (allowlist)
# OpenAI API
iptables -A OUTPUT -d api.openai.com -p tcp --dport 443 -j ACCEPT

# Anthropic API
iptables -A OUTPUT -d api.anthropic.com -p tcp --dport 443 -j ACCEPT

# Weather API (example)
iptables -A OUTPUT -d api.weatherapi.com -p tcp --dport 443 -j ACCEPT

# MongoDB (if on different server)
iptables -A OUTPUT -d 10.0.1.20 -p tcp --dport 27017 -j ACCEPT

# Package updates (uncomment when needed, then comment out again)
# iptables -A OUTPUT -p tcp --dport 80 -j ACCEPT
# iptables -A OUTPUT -p tcp --dport 443 -j ACCEPT

# NTP for time sync
iptables -A OUTPUT -p udp --dport 123 -j ACCEPT

# Log dropped packets (for debugging)
iptables -A OUTPUT -j LOG --log-prefix "iptables-dropped: " --log-level 4

# Drop all other outbound
iptables -A OUTPUT -j DROP

# Save rules
iptables-save > /etc/iptables/rules.v4

echo "Firewall rules applied successfully"
```

**Make it persistent:**
```bash
# Install iptables-persistent
sudo apt-get install iptables-persistent

# Or manually save
sudo iptables-save > /etc/iptables/rules.v4
sudo ip6tables-save > /etc/iptables/rules.v6
```

## 2. Cloud Security Group Configuration

### AWS Security Group Example

**Inbound Rules:**
```
Port    Protocol    Source                  Description
22      TCP         Your-IP/32              SSH (Management)
80      TCP         0.0.0.0/0               HTTP (will redirect to HTTPS)
443     TCP         0.0.0.0/0               HTTPS
3000    TCP         VPC-CIDR                Next.js (from load balancer only)
```

**Outbound Rules:**
```
Port    Protocol    Destination             Description
443     TCP         api.openai.com          OpenAI API
443     TCP         api.anthropic.com       Anthropic API
443     TCP         0.0.0.0/0               HTTPS (be more restrictive if possible)
27017   TCP         MongoDB-SG              MongoDB
```

## 3. Network Segmentation

### Recommended VPC Layout (AWS/Cloud)

```
VPC: 10.0.0.0/16

Subnets:
├── Public Subnet (10.0.1.0/24)
│   └── Load Balancer / Nginx Proxy
│
├── Private Subnet - Application (10.0.2.0/24)
│   └── API Command Application (No direct internet access)
│
└── Private Subnet - Database (10.0.3.0/24)
    └── MongoDB (Isolated from application subnet)

NAT Gateway: For application subnet to reach internet (for API calls)
```

## 4. Egress Filtering by Domain

If using a cloud NAT gateway or proxy, configure domain-based filtering:

```bash
# Using Squid Proxy for outbound filtering
# /etc/squid/squid.conf

# Define allowed domains
acl allowed_domains dstdomain .openai.com
acl allowed_domains dstdomain .anthropic.com
acl allowed_domains dstdomain .weatherapi.com
acl allowed_domains dstdomain .mongodb.com

# SSL bump configuration (for HTTPS inspection)
http_port 3128 ssl-bump cert=/etc/squid/ssl/squid.pem

# Allow only specific domains
http_access deny !allowed_domains
http_access allow localhost
http_access deny all
```

Then configure your application to use the proxy:
```bash
export HTTP_PROXY=http://10.0.1.30:3128
export HTTPS_PROXY=http://10.0.1.30:3128
```

## 5. MongoDB Security

### MongoDB Configuration
```yaml
# /etc/mongod.conf

net:
  port: 27017
  bindIp: 10.0.3.10  # Internal IP only, NOT 0.0.0.0
  ssl:
    mode: requireSSL
    PEMKeyFile: /etc/ssl/mongodb.pem

security:
  authorization: enabled

# Firewall rules for MongoDB server
# Only allow from application subnet
# iptables -A INPUT -p tcp --dport 27017 -s 10.0.2.0/24 -j ACCEPT
```

## 6. VPN Configuration (For Admin Access)

### WireGuard VPN Setup

```bash
# Server setup
apt install wireguard

# Generate keys
wg genkey | tee privatekey | wg pubkey > publickey

# /etc/wireguard/wg0.conf
[Interface]
PrivateKey = SERVER_PRIVATE_KEY
Address = 10.10.0.1/24
ListenPort = 51820

[Peer]
# Admin 1
PublicKey = ADMIN1_PUBLIC_KEY
AllowedIPs = 10.10.0.2/32

[Peer]
# Admin 2
PublicKey = ADMIN2_PUBLIC_KEY
AllowedIPs = 10.10.0.3/32

# Start VPN
systemctl enable wg-quick@wg0
systemctl start wg-quick@wg0
```

**Update Nginx to allow VPN IPs:**
```nginx
location /admin {
    allow 10.10.0.0/24;  # VPN network
    deny all;
    # ... rest of config
}
```

## 7. Intrusion Detection (Fail2Ban)

```bash
# Install
apt-get install fail2ban

# /etc/fail2ban/jail.local
[DEFAULT]
bantime = 3600
findtime = 600
maxretry = 5

[nginx-limit-req]
enabled = true
filter = nginx-limit-req
logpath = /var/log/nginx/api-command-error.log
maxretry = 3

[nginx-401]
enabled = true
filter = nginx-401
logpath = /var/log/nginx/api-command-access.log
maxretry = 10

[sshd]
enabled = true
port = ssh
logpath = /var/log/auth.log
maxretry = 3
bantime = 86400
```

## 8. DDoS Protection

### CloudFlare (Recommended for external-facing proxy)

1. **Enable CloudFlare in front of your server**
   - Automatic DDoS protection
   - WAF rules
   - Rate limiting
   - Bot protection

2. **Configure CloudFlare Firewall Rules:**
```
Rule 1: Block known bad IPs
- (ip.geoip.country in {"CN" "RU" "KP"})  # Adjust based on your needs
- Action: Block

Rule 2: Rate limit API endpoints
- (http.request.uri.path contains "/api")
- Requests > 100 in 1 minute
- Action: Challenge

Rule 3: Protect admin panel
- (http.request.uri.path contains "/admin")
- (ip.src ne YOUR_OFFICE_IP)
- Action: Block
```

### AWS Shield / WAF

If using AWS:
- Enable AWS Shield Standard (free, automatic)
- Configure AWS WAF with managed rule groups
- Set up rate-based rules

## 9. Monitoring & Alerting

### Monitor these metrics:

```bash
# CPU/Memory monitoring
apt-get install prometheus-node-exporter

# Log monitoring
apt-get install logwatch

# Network monitoring
apt-get install iftop nethogs

# Alert on:
- Failed authentication attempts > 10/hour
- Outbound connections to unknown IPs
- Unusual CPU/memory spikes
- Disk space < 20%
- SSL certificate expiration < 30 days
```

## 10. Security Checklist

- [ ] Firewall configured with default DENY policy
- [ ] Only essential ports open (22, 80, 443)
- [ ] Egress filtering enabled
- [ ] Admin access via VPN only
- [ ] MongoDB not exposed to internet
- [ ] SSL/TLS enabled everywhere
- [ ] Fail2Ban configured
- [ ] DDoS protection enabled
- [ ] Security updates automated
- [ ] Monitoring and alerting set up
- [ ] Backup and disaster recovery plan
- [ ] Incident response plan documented

## 11. Testing Your Security

```bash
# Port scan from external IP
nmap -sV -p- your-server-ip

# Test firewall rules
curl -I https://api.yourdomain.com
curl -I https://api.yourdomain.com/admin  # Should be blocked if not from allowed IP

# Test rate limiting
for i in {1..200}; do curl https://api.yourdomain.com/api/test; done

# Test egress filtering (from inside server)
ssh into server
curl https://malicious-site.com  # Should fail
curl https://api.openai.com      # Should succeed (if allowlisted)
```

## 12. Compliance Considerations

If handling sensitive data:
- **PCI DSS**: Additional network segmentation required
- **HIPAA**: Encryption in transit and at rest mandatory
- **GDPR**: Data residency and access controls
- **SOC 2**: Audit logging and monitoring required

## Emergency Response

If you detect a breach:

1. **Isolate** - Block the server at firewall level
2. **Assess** - Review logs to understand attack vector
3. **Contain** - Revoke compromised credentials
4. **Recover** - Restore from clean backup
5. **Review** - Update security measures

---

**Remember**: Defense in depth. No single layer is perfect, but multiple layers make successful attacks much harder.
