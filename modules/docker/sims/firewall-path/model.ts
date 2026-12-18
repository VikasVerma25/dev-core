// Does a host firewall rule stop traffic to a published port? Docker iptables backend (the default), bridge network.
// Rules from the Docker packet-filtering docs, checked against recordings (model.test.ts).
export type Publish = 'all' | 'loopback' | 'none' // -p 5432:8000, -p 127.0.0.1:5432:8000, no -p
export type Rule = 'none' | 'input' | 'user-port' | 'user-orig'
export type Client = 'remote' | 'same-network'

export const RULES: Record<Rule, { label: string; cmd: string }> = {
  none: { label: 'no rule', cmd: '' },
  input: { label: 'INPUT drop 5432 (ufw-style)', cmd: 'iptables -I INPUT -p tcp --dport 5432 -j DROP' },
  'user-port': { label: 'DOCKER-USER drop --dport 5432', cmd: 'iptables -I DOCKER-USER -p tcp --dport 5432 -j DROP' },
  'user-orig': { label: 'DOCKER-USER drop original port 5432', cmd: 'iptables -I DOCKER-USER -p tcp -m conntrack --ctorigdstport 5432 --ctdir ORIGINAL -j DROP' },
}

export interface Result { ok: boolean; error: string | null; why: string }

export function check(publish: Publish, rule: Rule, client: Client): Result {
  if (client === 'same-network')
    return { ok: true, error: null, why: 'Containers on one network talk directly (db:8000). No publishing, no host firewall in the way.' }
  if (publish === 'none') return { ok: false, error: 'Connection refused', why: 'Not published: nothing listens on the host port. The safest database port is one that is never published.' }
  if (publish === 'loopback') return { ok: false, error: 'Connection refused', why: 'Published on 127.0.0.1 only: the host\'s network address has nothing listening.' }
  if (rule === 'input')
    return { ok: true, error: null, why: 'Docker rewrites the destination in the nat table before INPUT is consulted, so the packet is forwarded, not delivered to the host. ufw-style rules never see it.' }
  if (rule === 'user-port')
    return { ok: true, error: null, why: 'DOCKER-USER sees the packet after the rewrite: its port is now the container port (8000), so --dport 5432 never matches.' }
  if (rule === 'user-orig')
    return { ok: false, error: 'timed out', why: 'conntrack remembers the original destination port, so the rule matches and drops the packet. The client waits until it gives up.' }
  return { ok: true, error: null, why: 'Published on all host addresses: anyone who can reach the host can reach the port.' }
}
