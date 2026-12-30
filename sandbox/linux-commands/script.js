(function () {
  const HOST_LABEL = {
    'hq-srv': 'HQ-SRV',
    'br-srv': 'BR-SRV',
    isp: 'ISP',
    'hq-cli': 'HQ-CLI',
    'hq-sw': 'HQ-SW',
    'br-cli': 'BR-CLI'
  };

  function blank(id) {
    return {
      id: id,
      hostname: 'localhost',
      cwd: '/root',
      timezone: 'UTC',
      address: '',
      gateway: '',
      dns: '',
      search: '',
      networkUp: false,
      sshPort: '22',
      sshRestarted: false,
      ipForward: '0',
      packages: {},
      users: { root: { uid: 0, password: true, wheel: true } },
      nodes: {
        '/': 'dir', '/root': 'dir', '/etc': 'dir', '/etc/net': 'dir', '/etc/net/ifaces': 'dir',
        '/etc/net/ifaces/ens3': 'dir', '/etc/openssh': 'dir', '/etc/bind': 'dir', '/etc/bind/zone': 'dir',
        '/etc/ansible': 'dir', '/etc/nginx': 'dir', '/etc/nginx/sites-available.d': 'dir',
        '/var': 'dir', '/var/www': 'dir', '/var/www/html': 'dir', '/mnt': 'dir', '/raid': 'dir',
        '/home': 'dir', '/tmp': 'dir', '/opt': 'dir',
        '/etc/hostname': 'localhost\n',
        '/etc/sysconfig/network': 'HOSTNAME=localhost\n',
        '/etc/openssh/sshd_config': 'Port 22\n',
        '/etc/passwd': 'root:x:0:0:root:/root:/bin/bash\n',
        '/etc/sudoers': 'root ALL=(ALL:ALL) ALL\n## Groups of commands\nWHEEL_USERS ALL=(ALL:ALL) ALL\n',
        '/etc/net/sysctl.conf': 'net.ipv4.ip_forward = 0\n',
        '/etc/chrony.conf': 'pool pool.ntp.org iburst\n',
        '/etc/fstab': '', '/etc/exports': '', '/etc/hosts': '127.0.0.1 localhost\n',
        '/proc/mdstat': 'unused devices: <none>\n'
      },
      raid: false, nfs: false, chrony: false, samba: false, docker: false, apache: false, nginx: false,
      editPath: '', editBuf: '', sambaUsers: {}, cups: false, rsyslog: false, grafana: false, fail2ban: false
    };
  }

  const hosts = {
    'hq-srv': blank('hq-srv'),
    'br-srv': blank('br-srv'),
    isp: blank('isp'),
    'hq-cli': blank('hq-cli'),
    'hq-sw': blank('hq-sw'),
    'br-cli': blank('br-cli')
  };
  hosts['hq-cli'].address = '10.10.200.8/28';
  hosts['hq-cli'].gateway = '10.10.200.1';
  hosts['hq-cli'].dns = '10.10.100.2';
  hosts['hq-cli'].search = 'skl-edu.test';
  hosts['hq-cli'].networkUp = true;
  hosts.isp.nodes['/etc/net/ifaces/ens3/ipv4address'] = '172.16.1.1/28\n';
  hosts.isp.address = '172.16.1.1/28';
  hosts.isp.networkUp = true;

  let activeId = 'hq-srv';
  function box() { return hosts[activeId]; }
  function step(text, hints, check) { return { text: text, hints: hints, check: check }; }
  function normalize(cmd) { return String(cmd || '').replace(/^\s*sudo\s+/, '').replace(/\s+/g, ' ').trim(); }
  function unquote(s) { return String(s || '').replace(/^["']|["']$/g, ''); }
  function file(path) { return String(box().nodes[path] || ''); }
  function hasLine(path, line) { return file(path).split('\n').some(function (item) { return item.trim() === line; }); }
  function lastPort(text) {
    const all = String(text || '').match(/Port (\d+)/g) || [];
    return all.length ? all[all.length - 1].replace('Port ', '') : '22';
  }
  function fqdn(s) {
    if (s.hostname.indexOf('.') !== -1) return s.hostname;
    if (s.id === 'isp' || s.id === 'hq-sw') return s.hostname;
    return s.hostname === 'localhost' ? 'localhost' : s.hostname + '.skl-edu.test';
  }
  function persistName(s) {
    const line = (s.nodes['/etc/sysconfig/network'] || '').match(/^HOSTNAME=(.*)$/m);
    return line ? line[1].trim() : 'localhost';
  }
  function applyNetwork(s) {
    const addr = (s.nodes['/etc/net/ifaces/ens3/ipv4address'] || '').trim();
    const route = (s.nodes['/etc/net/ifaces/ens3/ipv4route'] || '').trim();
    const resolv = s.nodes['/etc/net/ifaces/ens3/resolv.conf'] || '';
    s.address = addr;
    s.gateway = ((route.match(/default via (\S+)/) || [])[1]) || '';
    s.dns = ((resolv.match(/nameserver (\S+)/) || [])[1]) || '';
    s.search = ((resolv.match(/search (\S+)/) || [])[1]) || s.search;
    s.networkUp = !!addr;
  }

  function seedReady(s) {
    if (s.hostname !== 'localhost' && s.networkUp) return;
    const names = {
      'hq-srv': 'hq-srv.skl-edu.test',
      'br-srv': 'br-srv.skl-edu.test',
      isp: 'isp',
      'hq-cli': 'hq-cli.skl-edu.test',
      'hq-sw': 'hq-sw',
      'br-cli': 'br-cli.skl-edu.test'
    };
    const addrs = {
      'hq-srv': ['10.10.100.2/27', '10.10.100.1'],
      'br-srv': ['10.20.20.2/28', '10.20.20.1'],
      isp: ['172.16.1.1/28', ''],
      'hq-cli': ['10.10.200.8/28', '10.10.200.1'],
      'br-cli': ['10.20.30.2/29', '10.20.30.1']
    };
    s.hostname = names[s.id] || s.hostname;
    s.nodes['/etc/hostname'] = s.hostname + '\n';
    s.nodes['/etc/sysconfig/network'] = 'HOSTNAME=' + s.hostname + '\n';
    if (addrs[s.id]) {
      s.address = addrs[s.id][0];
      s.gateway = addrs[s.id][1];
      s.dns = '10.10.100.2';
      s.search = 'skl-edu.test';
      s.networkUp = true;
      s.nodes['/etc/net/ifaces/ens3/ipv4address'] = s.address + '\n';
    }
    s.timezone = 'Europe/Moscow';
    s.users.sshuser = { uid: 2026, password: true, wheel: true };
    s.sshPort = '2027';
    s.sshRestarted = true;
    s.nodes['/mnt/web'] = 'dir';
    s.nodes['/mnt/web/index.php'] = '<?php\n$servername = "localhost";\n$username = "webc";\n$password = "";\n$dbname = "webdb";\n';
    s.nodes['/mnt/web/dump.sql'] = 'dump\n';
    s.nodes['/mnt/docker'] = 'dir';
    s.nodes['/mnt/docker/site_latest.tar'] = 'image\n';
    s.nodes['/mnt/docker/mariadb_latest.tar'] = 'image\n';
    s.nodes['/mnt/Users.csv'] = 'csv\n';
    s.nodes['/etc/bind/zone/skl-edu.test.zone'] = 'hq-srv A 10.10.100.2\n';
  }

  const tasks = [
    { id: 'hq-look', host: 'hq-srv', title: 'Осмотр сервера', skill: 'Имя машины',
      goal: 'Практикум начинает с имени. Сначала смотрят текущее имя и адреса, ничего не меняя.',
      recap: ['hostname печатает короткое имя.', 'hostname -f печатает полное имя.', 'ip -c a показывает адреса.'],
      steps: [
        step('Посмотрите имя: hostname.', ['hostname'], function (s, cmd) { return cmd === 'hostname'; }),
        step('Посмотрите полное имя: hostname -f.', ['hostname -f'], function (s, cmd) { return cmd === 'hostname -f'; }),
        step('Посмотрите адреса: ip -c a.', ['ip -c a'], function (s, cmd) { return cmd === 'ip -c a' || cmd === 'ip -c -br a'; })
      ] },
    { id: 'hq-name', host: 'hq-srv', title: 'Выдача имени', skill: 'Полное имя',
      goal: 'Имя задают полным: hq-srv.skl-edu.test. Затем та же строка в /etc/sysconfig/network и exec bash. reboot проверяет, что имя сохранилось.',
      recap: ['hostnamectl set-hostname hq-srv.skl-edu.test', 'HOSTNAME= пишут в /etc/sysconfig/network', 'Без файла после reboot вернётся localhost.'],
      steps: [
        step('Задайте имя hq-srv.skl-edu.test.', ['hostnamectl set-hostname hq-srv.skl-edu.test'], function (s) { return s.hostname === 'hq-srv.skl-edu.test'; }),
        step('Запишите HOSTNAME в sysconfig.', ['echo "HOSTNAME=hq-srv.skl-edu.test" > /etc/sysconfig/network'], function (s) { return hasLine('/etc/sysconfig/network', 'HOSTNAME=hq-srv.skl-edu.test'); }),
        step('Обновите оболочку: exec bash.', ['exec bash'], function (s, cmd) { return cmd === 'exec bash' && s.hostname === 'hq-srv.skl-edu.test'; }),
        step('Проверьте hostname -f.', ['hostname -f'], function (s, cmd) { return cmd === 'hostname -f' && fqdn(s) === 'hq-srv.skl-edu.test'; }),
        step('Проверьте reboot.', ['reboot'], function (s, cmd) { return cmd === 'reboot' && persistName(s) === 'hq-srv.skl-edu.test'; })
      ] },
    { id: 'hq-addr', host: 'hq-srv', title: 'Настройка адреса', skill: 'Сеть сервера',
      goal: 'Адрес 10.10.100.2/27, шлюз 10.10.100.1, DNS свой и Яндекс. После записи перезапускают network.',
      recap: ['Адрес пишут в ipv4address.', 'Шлюз — default via.', 'Проверка: ping 10.10.100.1'],
      steps: [
        step('Запишите адрес 10.10.100.2/27.', ['echo "10.10.100.2/27" > /etc/net/ifaces/ens3/ipv4address'], function (s) { return hasLine('/etc/net/ifaces/ens3/ipv4address', '10.10.100.2/27'); }),
        step('Запишите шлюз.', ['echo "default via 10.10.100.1" > /etc/net/ifaces/ens3/ipv4route'], function (s) { return hasLine('/etc/net/ifaces/ens3/ipv4route', 'default via 10.10.100.1'); }),
        step('Запишите DNS 10.10.100.2.', ['echo "nameserver 10.10.100.2" > /etc/net/ifaces/ens3/resolv.conf'], function (s) { return /nameserver 10\.10\.100\.2/.test(file('/etc/net/ifaces/ens3/resolv.conf')); }),
        step('Добавьте 77.88.8.8.', ['echo "nameserver 77.88.8.8" >> /etc/net/ifaces/ens3/resolv.conf'], function (s) { return /77\.88\.8\.8/.test(file('/etc/net/ifaces/ens3/resolv.conf')); }),
        step('Примените сеть.', ['systemctl restart network'], function (s) { return s.address === '10.10.100.2/27'; }),
        step('Проверьте шлюз.', ['ping 10.10.100.1'], function (s, cmd) { return /^ping\b/.test(cmd) && /10\.10\.100\.1/.test(cmd) && s.networkUp; })
      ] },
    { id: 'isp-name', host: 'isp', title: 'Имя провайдера', skill: 'Короткое имя',
      goal: 'ISP называют коротко: isp. Принцип тот же: команда, файл, exec bash.',
      recap: ['hostnamectl set-hostname isp', 'HOSTNAME=isp'],
      steps: [
        step('Задайте имя isp.', ['hostnamectl set-hostname isp'], function (s) { return s.hostname === 'isp'; }),
        step('Запишите HOSTNAME=isp.', ['echo "HOSTNAME=isp" > /etc/sysconfig/network'], function (s) { return hasLine('/etc/sysconfig/network', 'HOSTNAME=isp'); }),
        step('Обновите оболочку.', ['exec bash'], function (s, cmd) { return cmd === 'exec bash' && s.hostname === 'isp'; })
      ] },
    { id: 'isp-nat', host: 'isp', title: 'Выход в интернет', skill: 'NAT провайдера',
      goal: 'ISP выпускает сети HQ и BR наружу: ip_forward, MASQUERADE и сохранение правил.',
      recap: ['sysctl -w net.ipv4.ip_forward=1', 'MASQUERADE для 172.16.1.0/28 и 172.16.2.0/28', 'iptables-save сохраняет правила.'],
      steps: [
        step('Включите пересылку в sysctl.', ['sed -i "s/net.ipv4.ip_forward = 0/net.ipv4.ip_forward = 1/" /etc/net/sysctl.conf'], function (s) { return /ip_forward = 1/.test(file('/etc/net/sysctl.conf')); }),
        step('Примените пересылку.', ['sysctl -w net.ipv4.ip_forward=1'], function (s) { return s.ipForward === '1'; }),
        step('Посмотрите аплинк.', ['ip -c -br a'], function (s, cmd) { return cmd === 'ip -c -br a' || cmd === 'ip -c a'; }),
        step('Добавьте MASQUERADE для HQ.', ['iptables -t nat -A POSTROUTING -s 172.16.1.0/28 -o ens3 -j MASQUERADE'], function (s) { return /172\.16\.1\.0\/28/.test(file('/tmp/iptables.nat')); }),
        step('Добавьте MASQUERADE для BR.', ['iptables -t nat -A POSTROUTING -s 172.16.2.0/28 -o ens3 -j MASQUERADE'], function (s) { return /172\.16\.2\.0\/28/.test(file('/tmp/iptables.nat')); }),
        step('Сохраните правила.', ['iptables-save > /etc/sysconfig/iptables'], function (s) { return /MASQUERADE/.test(file('/etc/sysconfig/iptables')); }),
        step('Включите iptables.', ['systemctl enable --now iptables.service'], function (s, cmd) { return /iptables/.test(cmd); }),
        step('Проверьте пересылку.', ['sysctl net.ipv4.ip_forward'], function (s, cmd) { return cmd === 'sysctl net.ipv4.ip_forward' && s.ipForward === '1'; })
      ] },
    { id: 'hq-user', host: 'hq-srv', title: 'Учётная запись', skill: 'sshuser',
      goal: 'sshuser с UID 2026, паролем P@ssw0rd и sudo без пароля.',
      recap: ['useradd sshuser -u 2026', 'usermod -aG wheel', 'NOPASSWD в /etc/sudoers'],
      steps: [
        step('Создайте sshuser с UID 2026.', ['useradd sshuser -u 2026'], function (s) { return s.users.sshuser && s.users.sshuser.uid === 2026; }),
        step('Задайте пароль.', ['passwd sshuser'], function (s) { return s.users.sshuser && s.users.sshuser.password; }),
        step('Добавьте в wheel.', ['usermod -aG wheel sshuser'], function (s) { return s.users.sshuser && s.users.sshuser.wheel; }),
        step('Разрешите sudo без пароля.', ['echo "sshuser ALL=(ALL:ALL) NOPASSWD: ALL" >> /etc/sudoers'], function (s) { return /NOPASSWD: ALL/.test(file('/etc/sudoers')); })
      ] },
    { id: 'br-name', host: 'br-srv', title: 'Имя сервера филиала', skill: 'Имя филиала',
      goal: 'На филиале полное имя br-srv.skl-edu.test.',
      recap: ['hostnamectl set-hostname br-srv.skl-edu.test', 'HOSTNAME сохраняет имя.'],
      steps: [
        step('Задайте имя br-srv.skl-edu.test.', ['hostnamectl set-hostname br-srv.skl-edu.test'], function (s) { return s.hostname === 'br-srv.skl-edu.test'; }),
        step('Запишите HOSTNAME.', ['echo "HOSTNAME=br-srv.skl-edu.test" > /etc/sysconfig/network'], function (s) { return hasLine('/etc/sysconfig/network', 'HOSTNAME=br-srv.skl-edu.test'); }),
        step('Обновите оболочку.', ['exec bash'], function (s, cmd) { return cmd === 'exec bash'; }),
        step('Проверьте hostname -f.', ['hostname -f'], function (s, cmd) { return cmd === 'hostname -f' && fqdn(s) === 'br-srv.skl-edu.test'; })
      ] },
    { id: 'br-addr', host: 'br-srv', title: 'Адрес филиала', skill: 'Сеть филиала',
      goal: 'BR-SRV: 10.20.20.2/28, шлюз 10.20.20.1.',
      recap: ['Адрес филиала в ipv4address', 'Шлюз Ideco: 10.20.20.1'],
      steps: [
        step('Запишите адрес.', ['echo "10.20.20.2/28" > /etc/net/ifaces/ens3/ipv4address'], function (s) { return hasLine('/etc/net/ifaces/ens3/ipv4address', '10.20.20.2/28'); }),
        step('Запишите шлюз.', ['echo "default via 10.20.20.1" > /etc/net/ifaces/ens3/ipv4route'], function (s) { return /10\.20\.20\.1/.test(file('/etc/net/ifaces/ens3/ipv4route')); }),
        step('Запишите DNS 10.10.100.2.', ['echo "nameserver 10.10.100.2" > /etc/net/ifaces/ens3/resolv.conf'], function (s) { return /10\.10\.100\.2/.test(file('/etc/net/ifaces/ens3/resolv.conf')); }),
        step('Добавьте 77.88.8.8.', ['echo "nameserver 77.88.8.8" >> /etc/net/ifaces/ens3/resolv.conf'], function (s) { return /77\.88\.8\.8/.test(file('/etc/net/ifaces/ens3/resolv.conf')); }),
        step('Примените сеть.', ['systemctl restart network'], function (s) { return s.address === '10.20.20.2/28'; }),
        step('Проверьте шлюз.', ['ping 10.20.20.1'], function (s, cmd) { return /^ping\b/.test(cmd) && s.networkUp; })
      ] },
    { id: 'br-user', host: 'br-srv', title: 'Учётная запись филиала', skill: 'sshuser',
      goal: 'На BR-SRV та же учётка sshuser.',
      recap: ['UID 2026', 'wheel и NOPASSWD'],
      steps: [
        step('Создайте sshuser.', ['useradd sshuser -u 2026'], function (s) { return s.users.sshuser && s.users.sshuser.uid === 2026; }),
        step('Задайте пароль.', ['passwd sshuser'], function (s) { return s.users.sshuser && s.users.sshuser.password; }),
        step('Добавьте в wheel.', ['usermod -aG wheel sshuser'], function (s) { return s.users.sshuser && s.users.sshuser.wheel; }),
        step('Допишите sudoers.', ['echo "sshuser ALL=(ALL:ALL) NOPASSWD: ALL" >> /etc/sudoers'], function (s) { return /NOPASSWD: ALL/.test(file('/etc/sudoers')); })
      ] },
    { id: 'hq-ssh', host: 'hq-srv', title: 'Доступ по SSH', skill: 'Порт 2027',
      goal: 'Порт 2027, вход только sshuser, две попытки, баннер Authorized access only.',
      recap: ['Port 2027 дописывают в sshd_config', 'Баннер лежит в /etc/openssh/banner', 'После правок systemctl restart sshd'],
      steps: [
        step('Допишите Port 2027.', ['echo "Port 2027" >> /etc/openssh/sshd_config'], function (s) { return /Port 2027/.test(file('/etc/openssh/sshd_config')); }),
        step('Разрешите только sshuser.', ['echo "AllowUsers sshuser" >> /etc/openssh/sshd_config'], function (s) { return /AllowUsers sshuser/.test(file('/etc/openssh/sshd_config')); }),
        step('Ограничьте попытки.', ['echo "MaxAuthTries 2" >> /etc/openssh/sshd_config'], function (s) { return /MaxAuthTries 2/.test(file('/etc/openssh/sshd_config')); }),
        step('Создайте баннер.', ['echo "Authorized access only" > /etc/openssh/banner'], function (s) { return /Authorized access only/.test(file('/etc/openssh/banner')); }),
        step('Подключите баннер.', ['echo "Banner /etc/openssh/banner" >> /etc/openssh/sshd_config'], function (s) { return /Banner \/etc\/openssh\/banner/.test(file('/etc/openssh/sshd_config')); }),
        step('Перезапустите sshd.', ['systemctl restart sshd'], function (s) { return s.sshRestarted && s.sshPort === '2027'; })
      ] },
    { id: 'br-ssh', host: 'br-srv', title: 'Доступ по SSH на филиале', skill: 'Порт 2027',
      goal: 'На филиале SSH настраивают так же, по одной команде.',
      recap: ['Те же Port, AllowUsers, MaxAuthTries и Banner', 'systemctl restart sshd'],
      steps: [
        step('Допишите Port 2027.', ['echo "Port 2027" >> /etc/openssh/sshd_config'], function (s) { return /Port 2027/.test(file('/etc/openssh/sshd_config')); }),
        step('Разрешите sshuser.', ['echo "AllowUsers sshuser" >> /etc/openssh/sshd_config'], function (s) { return /AllowUsers sshuser/.test(file('/etc/openssh/sshd_config')); }),
        step('Допишите MaxAuthTries 2.', ['echo "MaxAuthTries 2" >> /etc/openssh/sshd_config'], function (s) { return /MaxAuthTries 2/.test(file('/etc/openssh/sshd_config')); }),
        step('Создайте баннер.', ['echo "Authorized access only" > /etc/openssh/banner'], function (s) { return /Authorized access only/.test(file('/etc/openssh/banner')); }),
        step('Подключите баннер.', ['echo "Banner /etc/openssh/banner" >> /etc/openssh/sshd_config'], function (s) { return /Banner \/etc\/openssh\/banner/.test(file('/etc/openssh/sshd_config')); }),
        step('Перезапустите sshd.', ['systemctl restart sshd'], function (s) { return s.sshRestarted && s.sshPort === '2027'; })
      ] },
    { id: 'hq-sw', host: 'hq-sw', title: 'Коммутация сети', skill: 'Open vSwitch',
      goal: 'Если HQ-SW — виртуальная машина, мост собирают через ovs-vsctl.',
      recap: ['ens3 — транк 100,200,999', 'ens4 — VLAN 100', 'ens5 — VLAN 200', 'MGMT — VLAN 999'],
      steps: [
        step('Задайте имя hq-sw.', ['hostnamectl set-hostname hq-sw'], function (s) { return s.hostname === 'hq-sw'; }),
        step('Сохраните HOSTNAME=hq-sw.', ['echo "HOSTNAME=hq-sw" > /etc/sysconfig/network'], function (s) { return hasLine('/etc/sysconfig/network', 'HOSTNAME=hq-sw'); }),
        step('Создайте мост.', ['ovs-vsctl add-br hq-sw'], function (s) { return /Bridge hq-sw/.test(file('/tmp/ovs')); }),
        step('Добавьте транк ens3.', ['ovs-vsctl add-port hq-sw ens3 trunks=100,200,999'], function (s) { return /trunks=100,200,999/.test(file('/tmp/ovs')); }),
        step('Добавьте ens4 tag=100.', ['ovs-vsctl add-port hq-sw ens4 tag=100'], function (s) { return /ens4 tag=100/.test(file('/tmp/ovs')); }),
        step('Добавьте ens5 tag=200.', ['ovs-vsctl add-port hq-sw ens5 tag=200'], function (s) { return /ens5 tag=200/.test(file('/tmp/ovs')); }),
        step('Добавьте MGMT.', ['ovs-vsctl add-port hq-sw MGMT tag=999 -- set interface MGMT type=internal'], function (s) { return /MGMT/.test(file('/tmp/ovs')); }),
        step('Проверьте мост.', ['ovs-vsctl show'], function (s, cmd) { return cmd === 'ovs-vsctl show' && /Bridge hq-sw/.test(file('/tmp/ovs')); })
      ] },
    { id: 'cli-name', host: 'hq-cli', title: 'Имя клиента', skill: 'Клиент',
      goal: 'На клиенте сначала su -, затем полное имя hq-cli.skl-edu.test.',
      recap: ['su - даёт root', 'hostnamectl и файл HOSTNAME'],
      steps: [
        step('Получите root: su -.', ['su -'], function (s, cmd) { return cmd === 'su -' || cmd === 'su'; }),
        step('Задайте имя.', ['hostnamectl set-hostname hq-cli.skl-edu.test'], function (s) { return s.hostname === 'hq-cli.skl-edu.test'; }),
        step('Запишите HOSTNAME.', ['echo "HOSTNAME=hq-cli.skl-edu.test" > /etc/sysconfig/network'], function (s) { return hasLine('/etc/sysconfig/network', 'HOSTNAME=hq-cli.skl-edu.test'); }),
        step('Обновите оболочку.', ['exec bash'], function (s, cmd) { return cmd === 'exec bash'; })
      ] },
    { id: 'cli-dhcp', host: 'hq-cli', title: 'Проверка адреса клиента', skill: 'Проверка DHCP',
      goal: 'HQ-CLI адрес сам не задаёт. Проверяют ip -c a и DNS.',
      recap: ['Адрес из пула 10.10.200.2–14', 'Домен skl-edu.test'],
      steps: [
        step('Посмотрите адрес.', ['ip -c a'], function (s, cmd) { return cmd === 'ip -c a' || cmd === 'ip -c -br a'; }),
        step('Посмотрите DNS.', ['cat /etc/resolv.conf'], function (s, cmd) { return cmd === 'cat /etc/resolv.conf'; })
      ] },
    { id: 'br-cli-name', host: 'br-cli', title: 'Имя клиента филиала', skill: 'Клиент филиала',
      goal: 'BR-CLI тоже Linux: su -, полное имя и файл HOSTNAME. Адрес на этой машине задают в графике.',
      recap: ['hostnamectl set-hostname br-cli.skl-edu.test'],
      steps: [
        step('Получите root.', ['su -'], function (s, cmd) { return cmd === 'su -' || cmd === 'su'; }),
        step('Задайте имя.', ['hostnamectl set-hostname br-cli.skl-edu.test'], function (s) { return s.hostname === 'br-cli.skl-edu.test'; }),
        step('Запишите HOSTNAME.', ['echo "HOSTNAME=br-cli.skl-edu.test" > /etc/sysconfig/network'], function (s) { return hasLine('/etc/sysconfig/network', 'HOSTNAME=br-cli.skl-edu.test'); }),
        step('Обновите оболочку.', ['exec bash'], function (s, cmd) { return cmd === 'exec bash'; })
      ] },
    { id: 'hq-dns', host: 'hq-srv', title: 'Служба DNS', skill: 'BIND',
      goal: 'Основной DNS — HQ-SRV. Ставят bind, слушают адрес сервера, пересылают на 77.88.8.8 и проверяют зоны.',
      recap: ['options.conf: listen-on, forwarders, allow-query', 'Зоны уже лежат в /etc/bind/zone', 'Проверка: host hq-srv.skl-edu.test'],
      steps: [
        step('Установите bind.', ['apt-get install -y bind bind-utils'], function (s) { return !!s.packages.bind; }),
        step('Разрешите слушать 10.10.100.2.', ['echo "listen-on { 127.0.0.1; 10.10.100.2; };" > /etc/bind/options.conf'], function (s) { return /10\.10\.100\.2/.test(file('/etc/bind/options.conf')); }),
        step('Включите forward only.', ['echo "forward only;" >> /etc/bind/options.conf'], function (s) { return /forward only/.test(file('/etc/bind/options.conf')); }),
        step('Задайте forwarders.', ['echo "forwarders { 77.88.8.8; };" >> /etc/bind/options.conf'], function (s) { return /77\.88\.8\.8/.test(file('/etc/bind/options.conf')); }),
        step('Разрешите запросы.', ['echo "allow-query { any; };" >> /etc/bind/options.conf'], function (s) { return /allow-query/.test(file('/etc/bind/options.conf')); }),
        step('Проверьте прямую зону.', ['cat /etc/bind/zone/skl-edu.test.zone'], function (s, cmd) { return cmd === 'cat /etc/bind/zone/skl-edu.test.zone'; }),
        step('Включите bind.', ['systemctl enable --now bind.service'], function (s) { return !!s.packages.bindOn; }),
        step('Проверьте имя сервера.', ['host hq-srv.skl-edu.test'], function (s, cmd) { return cmd === 'host hq-srv.skl-edu.test' && !!s.packages.bindOn; })
      ] },
    { id: 'isp-time', host: 'isp', title: 'Часовой пояс провайдера', skill: 'Europe/Moscow',
      goal: 'На Linux-машинах пояс ставят один раз: Europe/Moscow.',
      recap: ['timedatectl set-timezone Europe/Moscow'],
      steps: [
        step('Поставьте Europe/Moscow.', ['timedatectl set-timezone Europe/Moscow'], function (s) { return s.timezone === 'Europe/Moscow'; }),
        step('Проверьте пояс.', ['timedatectl'], function (s, cmd) { return cmd === 'timedatectl' && s.timezone === 'Europe/Moscow'; })
      ] },
    { id: 'hq-time', host: 'hq-srv', title: 'Часовой пояс сервера', skill: 'Europe/Moscow',
      goal: 'На HQ-SRV тот же пояс.',
      recap: ['timedatectl set-timezone Europe/Moscow'],
      steps: [step('Поставьте Europe/Moscow.', ['timedatectl set-timezone Europe/Moscow'], function (s) { return s.timezone === 'Europe/Moscow'; })] },
    { id: 'br-time', host: 'br-srv', title: 'Часовой пояс филиала', skill: 'Europe/Moscow',
      goal: 'На BR-SRV тот же пояс.',
      recap: ['timedatectl set-timezone Europe/Moscow'],
      steps: [step('Поставьте Europe/Moscow.', ['timedatectl set-timezone Europe/Moscow'], function (s) { return s.timezone === 'Europe/Moscow'; })] },
    { id: 'cli-time', host: 'hq-cli', title: 'Часовой пояс клиента', skill: 'Europe/Moscow',
      goal: 'На клиенте тот же пояс.',
      recap: ['timedatectl set-timezone Europe/Moscow'],
      steps: [step('Поставьте Europe/Moscow.', ['timedatectl set-timezone Europe/Moscow'], function (s) { return s.timezone === 'Europe/Moscow'; })] },

    { id: 'm2-stand', host: 'hq-srv', ready: true, title: 'Сверка стенда', skill: 'Перед модулем 2',
      goal: 'Модуль 2 не повторяет модуль 1. Сверяют адрес, имя и диски sdb/sdc.',
      recap: ['ip -c -br a', 'hostname -f', 'lsblk'],
      steps: [
        step('Посмотрите адреса.', ['ip -c -br a'], function (s, cmd) { return cmd === 'ip -c -br a' || cmd === 'ip -c a'; }),
        step('Посмотрите полное имя.', ['hostname -f'], function (s, cmd) { return cmd === 'hostname -f'; }),
        step('Посмотрите диски.', ['lsblk'], function (s, cmd) { return cmd === 'lsblk'; })
      ] },
    { id: 'samba', host: 'br-srv', ready: true, title: 'Контроллер домена', skill: 'Контроллер домена',
      goal: 'На BR-SRV поднимают домен skl-edu.test: пакет, provision, krb5 и служба samba.',
      recap: ['task-samba-dc', 'samba-tool domain provision', 'systemctl enable --now samba'],
      steps: [
        step('Установите task-samba-dc.', ['apt-get install -y task-samba-dc'], function (s) { return !!s.packages['task-samba-dc']; }),
        step('Удалите старый smb.conf.', ['rm -f /etc/samba/smb.conf'], function (s, cmd) { return cmd === 'rm -f /etc/samba/smb.conf'; }),
        step('Выполните domain provision.', ['samba-tool domain provision --realm=SKL-EDU.TEST --domain=SKL-EDU --server-role=dc --dns-backend=SAMBA_INTERNAL --option="dns forwarder=10.10.100.2" --adminpass=\'P@ssw0rd\''], function (s) { return s.samba && /SKL-EDU\.TEST/.test(file('/var/lib/samba/private/krb5.conf')); }),
        step('Скопируйте krb5.conf.', ['cp /var/lib/samba/private/krb5.conf /etc/krb5.conf'], function (s) { return /SKL-EDU\.TEST/.test(file('/etc/krb5.conf')); }),
        step('Включите samba.', ['systemctl enable --now samba'], function (s) { return !!s.packages.sambaOn; }),
        step('Проверьте домен.', ['samba-tool domain info 127.0.0.1'], function (s, cmd) { return /samba-tool domain info/.test(cmd) && s.samba; })
      ] },
    { id: 'samba-dns', host: 'br-srv', ready: true, title: 'DNS контроллера', skill: '127.0.0.1',
      goal: 'Контроллер должен спрашивать себя: nameserver 127.0.0.1 первой строкой и search skl-edu.test.',
      recap: ['Старую строку не удаляют', 'Первым ставят 127.0.0.1'],
      steps: [
        step('Поставьте nameserver 127.0.0.1 первым.', ['echo "nameserver 127.0.0.1" > /etc/net/ifaces/ens3/resolv.conf'], function (s) { return /^nameserver 127\.0\.0\.1/m.test(file('/etc/net/ifaces/ens3/resolv.conf')); }),
        step('Верните DNS головного офиса.', ['echo "nameserver 10.10.100.2" >> /etc/net/ifaces/ens3/resolv.conf'], function (s) { return /10\.10\.100\.2/.test(file('/etc/net/ifaces/ens3/resolv.conf')); }),
        step('Добавьте search skl-edu.test.', ['echo "search skl-edu.test" >> /etc/net/ifaces/ens3/resolv.conf'], function (s) { return /search skl-edu\.test/.test(file('/etc/net/ifaces/ens3/resolv.conf')); }),
        step('Перезапустите сеть.', ['systemctl restart network'], function (s, cmd) { return /restart network/.test(cmd); }),
        step('Проверьте host skl-edu.test.', ['host skl-edu.test'], function (s, cmd) { return cmd === 'host skl-edu.test'; })
      ] },
    { id: 'samba-users', host: 'br-srv', ready: true, title: 'Пользователи домена', skill: 'hquser1–5',
      goal: 'Группа hq и пять пользователей hquser1–5 с паролем P@ssw0rd.',
      recap: ['samba-tool group add hq', 'samba-tool user add', 'group addmembers'],
      steps: [
        step('Создайте группу hq.', ['samba-tool group add hq'], function (s) { return !!s.sambaUsers.hq; }),
        step('Создайте hquser1.', ['samba-tool user add hquser1 P@ssw0rd'], function (s) { return !!s.sambaUsers.hquser1; }),
        step('Создайте hquser2.', ['samba-tool user add hquser2 P@ssw0rd'], function (s) { return !!s.sambaUsers.hquser2; }),
        step('Создайте hquser3.', ['samba-tool user add hquser3 P@ssw0rd'], function (s) { return !!s.sambaUsers.hquser3; }),
        step('Создайте hquser4.', ['samba-tool user add hquser4 P@ssw0rd'], function (s) { return !!s.sambaUsers.hquser4; }),
        step('Создайте hquser5.', ['samba-tool user add hquser5 P@ssw0rd'], function (s) { return !!s.sambaUsers.hquser5; }),
        step('Добавьте пользователей в hq.', ['samba-tool group addmembers hq hquser1,hquser2,hquser3,hquser4,hquser5'], function (s) { return !!s.sambaUsers.members; }),
        step('Проверьте состав группы.', ['samba-tool group listmembers hq'], function (s, cmd) { return cmd === 'samba-tool group listmembers hq' && !!s.sambaUsers.members; })
      ] },
    { id: 'cli-domain', host: 'hq-cli', ready: true, title: 'Клиент в домене', skill: 'Клиент домена',
      goal: 'Клиенту указывают DNS контроллера 10.20.20.2 и ставят task-auth-ad-sssd. Ввод в домен на стенде завершают в Центре управления, затем reboot.',
      recap: ['DNS клиента переводят на BR-SRV', 'task-auth-ad-sssd', 'После ввода — reboot'],
      steps: [
        step('Посмотрите активное соединение.', ['nmcli -t -f NAME,DEVICE con show --active'], function (s, cmd) { return /nmcli/.test(cmd) && /con show/.test(cmd); }),
        step('Укажите DNS контроллера.', ['nmcli con mod "Wired connection 1" ipv4.ignore-auto-dns yes ipv4.dns 10.20.20.2 ipv4.dns-search skl-edu.test'], function (s) { return s.dns === '10.20.20.2'; }),
        step('Поднимите соединение.', ['nmcli con up "Wired connection 1"'], function (s, cmd) { return /nmcli con up/.test(cmd); }),
        step('Проверьте домен.', ['host skl-edu.test'], function (s, cmd) { return cmd === 'host skl-edu.test'; }),
        step('Установите пакет домена.', ['apt-get install -y task-auth-ad-sssd'], function (s) { return !!s.packages['task-auth-ad-sssd']; }),
        step('Перезагрузите клиент.', ['reboot'], function (s, cmd) { return cmd === 'reboot' && !!s.packages['task-auth-ad-sssd']; })
      ] },
    { id: 'cli-sudo', host: 'hq-cli', ready: true, title: 'Права sudo', skill: 'Только cat grep id',
      goal: 'Группе hq разрешают sudo только для cat, grep и id.',
      recap: ['libnss-role и roleadd hq wheel', 'SHELLCMD в /etc/sudoers', 'visudo -c проверяет файл'],
      steps: [
        step('Установите libnss-role.', ['apt-get install -y libnss-role'], function (s) { return !!s.packages['libnss-role']; }),
        step('Включите role.', ['control libnss-role'], function (s, cmd) { return cmd === 'control libnss-role'; }),
        step('Добавьте роль hq.', ['roleadd hq wheel'], function (s, cmd) { return cmd === 'roleadd hq wheel'; }),
        step('Допишите SHELLCMD.', ['echo "Cmnd_Alias SHELLCMD = /bin/cat, /bin/grep, /usr/bin/id" >> /etc/sudoers'], function (s) { return /SHELLCMD/.test(file('/etc/sudoers')); }),
        step('Ограничьте WHEEL_USERS.', ['echo "WHEEL_USERS ALL=(ALL:ALL) SHELLCMD" >> /etc/sudoers'], function (s) { return /WHEEL_USERS ALL=\(ALL:ALL\) SHELLCMD/.test(file('/etc/sudoers')); }),
        step('Проверьте sudoers.', ['visudo -c'], function (s, cmd) { return cmd === 'visudo -c' && /SHELLCMD/.test(file('/etc/sudoers')); })
      ] },
    { id: 'raid', host: 'hq-srv', ready: true, title: 'Дисковый массив', skill: '/raid',
      goal: 'Два диска собирают в RAID 0, форматируют ext4 и монтируют в /raid.',
      recap: ['mdadm --create /dev/md0', 'mkfs.ext4', 'fstab и mount -av'],
      steps: [
        step('Установите mdadm.', ['apt-get install -y mdadm'], function (s) { return !!s.packages.mdadm; }),
        step('Соберите md0.', ['mdadm --create --verbose /dev/md0 -l 0 -n 2 /dev/sdb /dev/sdc'], function (s) { return s.raid; }),
        step('Сохраните mdadm.conf.', ['mdadm --detail --scan --verbose | tee -a /etc/mdadm.conf'], function (s) { return /md0/.test(file('/etc/mdadm.conf')); }),
        step('Создайте ext4.', ['mkfs.ext4 /dev/md0'], function (s) { return /ext4/.test(file('/tmp/md0fs')); }),
        step('Создайте /raid.', ['mkdir /raid'], function (s) { return s.nodes['/raid'] === 'dir'; }),
        step('Пропишите fstab.', ['echo "/dev/md0 /raid ext4 defaults 0 0" >> /etc/fstab'], function (s) { return /\/dev\/md0/.test(file('/etc/fstab')); }),
        step('Смонтируйте.', ['mount -av'], function (s, cmd) { return cmd === 'mount -av' && /\/raid/.test(file('/tmp/mounted')); }),
        step('Проверьте mdstat.', ['cat /proc/mdstat'], function (s, cmd) { return cmd === 'cat /proc/mdstat' && s.raid; })
      ] },
    { id: 'nfs', host: 'hq-srv', ready: true, title: 'Общая папка', skill: 'Экспорт /raid/nfs',
      goal: 'Каталог /raid/nfs отдают сети 10.10.200.0/28.',
      recap: ['nfs-server и nfs-utils', '/etc/exports', 'exportfs -arv'],
      steps: [
        step('Установите NFS.', ['apt-get install -y nfs-server nfs-utils'], function (s) { return !!s.packages['nfs-server']; }),
        step('Создайте /raid/nfs.', ['mkdir /raid/nfs'], function (s) { return s.nodes['/raid/nfs'] === 'dir'; }),
        step('Откройте права.', ['chmod 777 /raid/nfs'], function (s, cmd) { return cmd === 'chmod 777 /raid/nfs'; }),
        step('Добавьте экспорт.', ['echo "/raid/nfs 10.10.200.0/28(rw,no_root_squash)" >> /etc/exports'], function (s) { return /10\.10\.200\.0\/28/.test(file('/etc/exports')); }),
        step('Опубликуйте экспорт.', ['exportfs -arv'], function (s, cmd) { return /exportfs/.test(cmd); }),
        step('Включите nfs-server.', ['systemctl enable --now nfs-server'], function (s) { return s.nfs; })
      ] },
    { id: 'nfs-cli', host: 'hq-cli', ready: true, title: 'Подключение общей папки', skill: 'Монтирование',
      goal: 'HQ-CLI монтирует 10.10.100.2:/raid/nfs в /mnt/nfs и создаёт test.txt.',
      recap: ['nfs-clients', 'строка в fstab', 'touch /mnt/nfs/test.txt'],
      steps: [
        step('Установите клиент NFS.', ['apt-get install -y nfs-utils nfs-clients'], function (s) { return !!s.packages['nfs-clients'] || !!s.packages['nfs-utils']; }),
        step('Создайте /mnt/nfs.', ['mkdir -p /mnt/nfs'], function (s) { return s.nodes['/mnt/nfs'] === 'dir'; }),
        step('Откройте права.', ['chmod -R 777 /mnt/nfs'], function (s, cmd) { return /chmod/.test(cmd) && /\/mnt\/nfs/.test(cmd); }),
        step('Пропишите fstab.', ['echo "10.10.100.2:/raid/nfs /mnt/nfs nfs defaults 0 0" >> /etc/fstab'], function (s) { return /\/mnt\/nfs/.test(file('/etc/fstab')); }),
        step('Смонтируйте.', ['mount -av'], function (s, cmd) { return cmd === 'mount -av'; }),
        step('Создайте test.txt.', ['touch /mnt/nfs/test.txt'], function (s) { return Object.prototype.hasOwnProperty.call(s.nodes, '/mnt/nfs/test.txt'); })
      ] },
    { id: 'chrony-isp', host: 'isp', ready: true, title: 'Сервер времени', skill: 'Сервер времени',
      goal: 'ISP становится сервером stratum 5.',
      recap: ['local stratum 5', 'allow 0.0.0.0/0', 'chronyc sources'],
      steps: [
        step('Установите chrony.', ['apt-get install -y chrony'], function (s) { return !!s.packages.chrony; }),
        step('Отключите pool.', ['sed -i "s/^pool /#pool /" /etc/chrony.conf'], function (s) { return /^#pool /m.test(file('/etc/chrony.conf')); }),
        step('Добавьте внешний сервер.', ['echo "server ntp5.ntp-servers.net iburst prefer minstratum 4" >> /etc/chrony.conf'], function (s) { return /ntp5\.ntp-servers\.net/.test(file('/etc/chrony.conf')); }),
        step('Сделайте stratum 5.', ['echo "local stratum 5" >> /etc/chrony.conf'], function (s) { return /local stratum 5/.test(file('/etc/chrony.conf')); }),
        step('Разрешите клиентов.', ['echo "allow 0.0.0.0/0" >> /etc/chrony.conf'], function (s) { return /allow 0\.0\.0\.0\/0/.test(file('/etc/chrony.conf')); }),
        step('Включите chronyd.', ['systemctl enable --now chronyd'], function (s) { return s.chrony; }),
        step('Проверьте sources.', ['chronyc sources'], function (s, cmd) { return cmd === 'chronyc sources' && s.chrony; })
      ] },
    { id: 'chrony-hq', host: 'hq-srv', ready: true, title: 'Время на сервере', skill: 'Клиент времени',
      goal: 'HQ-SRV берёт время у ISP 172.16.1.1.',
      recap: ['server 172.16.1.1 iburst'],
      steps: [
        step('Установите chrony.', ['apt-get install -y chrony'], function (s) { return !!s.packages.chrony; }),
        step('Отключите pool.', ['sed -i "s/^pool /#pool /" /etc/chrony.conf'], function (s) { return /^#pool /m.test(file('/etc/chrony.conf')); }),
        step('Укажите ISP.', ['echo "server 172.16.1.1 iburst" >> /etc/chrony.conf'], function (s) { return /server 172\.16\.1\.1/.test(file('/etc/chrony.conf')); }),
        step('Включите chronyd.', ['systemctl enable --now chronyd'], function (s) { return s.chrony; }),
        step('Проверьте sources.', ['chronyc sources'], function (s, cmd) { return cmd === 'chronyc sources'; })
      ] },
    { id: 'chrony-cli', host: 'hq-cli', ready: true, title: 'Время на клиенте', skill: 'Клиент времени',
      goal: 'HQ-CLI тоже берёт время у ISP 172.16.1.1.',
      recap: ['server 172.16.1.1 iburst'],
      steps: [
        step('Установите chrony.', ['apt-get install -y chrony'], function (s) { return !!s.packages.chrony; }),
        step('Укажите ISP.', ['echo "server 172.16.1.1 iburst" >> /etc/chrony.conf'], function (s) { return /172\.16\.1\.1/.test(file('/etc/chrony.conf')); }),
        step('Включите chronyd.', ['systemctl enable --now chronyd'], function (s) { return s.chrony; }),
        step('Проверьте sources.', ['chronyc sources'], function (s, cmd) { return cmd === 'chronyc sources'; })
      ] },
    { id: 'chrony-br', host: 'br-srv', ready: true, title: 'Время на филиале', skill: 'Клиент времени',
      goal: 'BR-SRV берёт время у ISP 172.16.2.1.',
      recap: ['server 172.16.2.1 iburst'],
      steps: [
        step('Установите chrony.', ['apt-get install -y chrony'], function (s) { return !!s.packages.chrony; }),
        step('Укажите ISP филиала.', ['echo "server 172.16.2.1 iburst" >> /etc/chrony.conf'], function (s) { return /172\.16\.2\.1/.test(file('/etc/chrony.conf')); }),
        step('Включите chronyd.', ['systemctl enable --now chronyd'], function (s) { return s.chrony; }),
        step('Проверьте sources.', ['chronyc sources'], function (s, cmd) { return cmd === 'chronyc sources'; })
      ] },
    { id: 'ansible', host: 'br-srv', ready: true, title: 'Инвентарь Ansible', skill: 'Инвентарь',
      goal: 'С BR-SRV управляют стендом. В inventory четыре узла, порт серверов 2027.',
      recap: ['ansible и sshpass', 'ansible_port=2027', 'ansible all -m ping'],
      steps: [
        step('Установите ansible и sshpass.', ['apt-get install -y ansible sshpass'], function (s) { return !!s.packages.ansible; }),
        step('Запишите HQ-SRV в inventory.', ['echo "HQ-SRV ansible_host=10.10.100.2 ansible_user=sshuser ansible_password=P@ssw0rd ansible_port=2027" > /etc/ansible/hosts'], function (s) { return /ansible_port=2027/.test(file('/etc/ansible/hosts')); }),
        step('Добавьте HQ-CLI.', ['echo "HQ-CLI ansible_host=10.10.200.8 ansible_user=user ansible_password=resu" >> /etc/ansible/hosts'], function (s) { return /HQ-CLI/.test(file('/etc/ansible/hosts')); }),
        step('Добавьте HQ-RTR.', ['echo "HQ-RTR ansible_host=10.10.10.1 ansible_user=net_admin ansible_password=P@ssw0rd ansible_connection=network_cli ansible_network_os=ios" >> /etc/ansible/hosts'], function (s) { return /HQ-RTR/.test(file('/etc/ansible/hosts')); }),
        step('Добавьте BR-RTR.', ['echo "BR-RTR ansible_host=10.20.10.1 ansible_user=net_admin ansible_password=P@ssw0rd ansible_connection=network_cli ansible_network_os=ios" >> /etc/ansible/hosts'], function (s) { return /BR-RTR/.test(file('/etc/ansible/hosts')); }),
        step('Отключите проверку ключа.', ['echo "host_key_checking = False" > /etc/ansible/ansible.cfg'], function (s) { return /host_key_checking = False/.test(file('/etc/ansible/ansible.cfg')); }),
        step('Поставьте коллекцию netcommon.', ['ansible-galaxy collection install ansible.netcommon'], function (s, cmd) { return /ansible.netcommon/.test(cmd); }),
        step('Поставьте коллекцию cisco.ios.', ['ansible-galaxy collection install cisco.ios'], function (s, cmd) { return /cisco.ios/.test(cmd); }),
        step('Проверьте ping.', ['ansible all -m ping'], function (s, cmd) { return cmd === 'ansible all -m ping' && /BR-RTR/.test(file('/etc/ansible/hosts')); })
      ] },
    { id: 'docker', host: 'br-srv', ready: true, title: 'Контейнеры Docker', skill: 'testapp',
      goal: 'На BR-SRV поднимают контейнеры db и testapp. Приложение слушает 8080.',
      recap: ['docker load загружает образы', 'compose.yaml описывает db и app', 'docker compose up -d'],
      steps: [
        step('Установите docker.', ['apt-get install -y docker-engine docker-compose-v2'], function (s) { return !!s.packages['docker-engine']; }),
        step('Включите docker.', ['systemctl enable --now docker.service'], function (s) { return s.docker; }),
        step('Смонтируйте образ.', ['mount /dev/sr0 /mnt/'], function (s, cmd) { return /mount \/dev\/sr0/.test(cmd); }),
        step('Загрузите site.', ['docker load < /mnt/docker/site_latest.tar'], function (s) { return /site:latest/.test(file('/tmp/docker-images')); }),
        step('Загрузите mariadb.', ['docker load < /mnt/docker/mariadb_latest.tar'], function (s) { return /mariadb:latest/.test(file('/tmp/docker-images')); }),
        step('Запишите compose: сервис database.', ['echo "container_name: db" > /root/compose.yaml'], function (s) { return /container_name: db/.test(file('/root/compose.yaml')); }),
        step('Добавьте образ mariadb.', ['echo "image: mariadb:latest" >> /root/compose.yaml'], function (s) { return /mariadb:latest/.test(file('/root/compose.yaml')); }),
        step('Добавьте testapp и порт 8080.', ['echo "container_name: testapp" >> /root/compose.yaml'], function (s) { return /testapp/.test(file('/root/compose.yaml')); }),
        step('Укажите публикацию 8080:8000.', ['echo "8080:8000" >> /root/compose.yaml'], function (s) { return /8080:8000/.test(file('/root/compose.yaml')); }),
        step('Запустите compose.', ['docker compose up -d'], function (s) { return !!s.packages.composeUp; }),
        step('Проверьте сайт.', ['curl -sI http://localhost:8080'], function (s, cmd) { return /curl/.test(cmd) && /8080/.test(cmd) && !!s.packages.composeUp; })
      ] },
    { id: 'apache', host: 'hq-srv', ready: true, title: 'Веб-сайт и база', skill: 'Apache и MariaDB',
      goal: 'Веб на HQ-SRV: lamp-server, файлы сайта, база webdb, пользователь web и импорт дампа.',
      recap: ['База webdb, пользователь web', 'Дамп переводят в UTF-8', 'Проверка curl http://localhost'],
      steps: [
        step('Установите lamp-server.', ['apt-get install -y lamp-server'], function (s) { return !!s.packages['lamp-server']; }),
        step('Смонтируйте образ.', ['mount /dev/sr0 /mnt/'], function (s, cmd) { return /mount/.test(cmd); }),
        step('Скопируйте index.php.', ['cp /mnt/web/index.php /var/www/html/index.php'], function (s) { return /servername/.test(file('/var/www/html/index.php')); }),
        step('Удалите index.html.', ['rm -f /var/www/html/index.html'], function (s, cmd) { return /index\.html/.test(cmd); }),
        step('Включите mariadb.', ['systemctl enable --now mariadb'], function (s, cmd) { return /mariadb/.test(cmd); }),
        step('Создайте базу и пользователя web.', ['mariadb -u root -e "CREATE DATABASE webdb; CREATE USER \'web\'@\'localhost\' IDENTIFIED BY \'P@ssw0rd\'; GRANT ALL PRIVILEGES ON webdb.* TO \'web\'@\'localhost\';"'], function (s) { return !!s.packages.webdb; }),
        step('Скопируйте дамп.', ['cp /mnt/web/dump.sql /root/dump.sql'], function (s) { return !!s.nodes['/root/dump.sql']; }),
        step('Переведите дамп в UTF-8.', ['iconv -f UTF-16LE -t UTF-8 /root/dump.sql -o /root/dump_new.sql'], function (s) { return !!s.nodes['/root/dump_new.sql']; }),
        step('Импортируйте дамп.', ['mariadb -u web -pP@ssw0rd -D webdb < /root/dump_new.sql'], function (s) { return !!s.packages.dumpIn; }),
        step('Пропишите доступ в index.php.', ['sed -i -E "s/webc/web/" /var/www/html/index.php'], function (s) { return /web/.test(file('/var/www/html/index.php')); }),
        step('Включите httpd2.', ['systemctl enable --now httpd2'], function (s) { return s.apache; }),
        step('Проверьте сайт.', ['curl -s http://localhost'], function (s, cmd) { return /curl/.test(cmd) && s.apache; })
      ] },
    { id: 'isp-pub', host: 'isp', ready: true, title: 'Проверка сайта снаружи', skill: 'Снаружи',
      goal: 'После проброса на роутерах с ISP проверяют оба сайта на порту 8080.',
      recap: ['curl http://172.16.1.2:8080', 'curl http://172.16.2.2:8080'],
      steps: [
        step('Проверьте сайт HQ.', ['curl http://172.16.1.2:8080'], function (s, cmd) { return /172\.16\.1\.2:8080/.test(cmd); }),
        step('Проверьте сайт BR.', ['curl http://172.16.2.2:8080'], function (s, cmd) { return /172\.16\.2\.2:8080/.test(cmd); })
      ] },
    { id: 'nginx', host: 'isp', ready: true, title: 'Обратный прокси', skill: 'Обратный прокси',
      goal: 'web.skl-edu.test ведёт на HQ, docker.skl-edu.test — на филиал.',
      recap: ['proxy_pass на :8080', 'nginx -t', 'systemctl enable --now nginx'],
      steps: [
        step('Установите nginx.', ['apt-get install -y nginx'], function (s) { return !!s.packages.nginx; }),
        step('Пропишите web.skl-edu.test.', ['echo "server_name web.skl-edu.test;" > /etc/nginx/sites-available.d/default.conf'], function (s) { return /web\.skl-edu\.test/.test(file('/etc/nginx/sites-available.d/default.conf')); }),
        step('Пропишите прокси HQ.', ['echo "proxy_pass http://172.16.1.2:8080;" >> /etc/nginx/sites-available.d/default.conf'], function (s) { return /172\.16\.1\.2:8080/.test(file('/etc/nginx/sites-available.d/default.conf')); }),
        step('Пропишите docker.skl-edu.test.', ['echo "server_name docker.skl-edu.test;" >> /etc/nginx/sites-available.d/default.conf'], function (s) { return /docker\.skl-edu\.test/.test(file('/etc/nginx/sites-available.d/default.conf')); }),
        step('Пропишите прокси BR.', ['echo "proxy_pass http://172.16.2.2:8080;" >> /etc/nginx/sites-available.d/default.conf'], function (s) { return /172\.16\.2\.2:8080/.test(file('/etc/nginx/sites-available.d/default.conf')); }),
        step('Включите сайт.', ['ln -s /etc/nginx/sites-available.d/default.conf /etc/nginx/sites-enabled.d/'], function (s, cmd) { return /ln -s/.test(cmd); }),
        step('Проверьте nginx -t.', ['nginx -t'], function (s, cmd) { return cmd === 'nginx -t'; }),
        step('Включите nginx.', ['systemctl enable --now nginx'], function (s) { return s.nginx; })
      ] },
    { id: 'cli-hosts', host: 'hq-cli', ready: true, title: 'Имена в hosts', skill: 'hosts',
      goal: 'Клиенту прописывают web и docker в /etc/hosts, чтобы открывать сайты по имени.',
      recap: ['web.skl-edu.test → 172.16.1.1', 'docker.skl-edu.test → 172.16.2.1'],
      steps: [
        step('Добавьте web.skl-edu.test.', ['echo "172.16.1.1 web.skl-edu.test" >> /etc/hosts'], function (s) { return /web\.skl-edu\.test/.test(file('/etc/hosts')); }),
        step('Добавьте docker.skl-edu.test.', ['echo "172.16.2.1 docker.skl-edu.test" >> /etc/hosts'], function (s) { return /docker\.skl-edu\.test/.test(file('/etc/hosts')); })
      ] },
    { id: 'web-auth', host: 'isp', ready: true, title: 'Пароль на сайт', skill: 'auth_basic',
      goal: 'Для web.skl-edu.test включают вход WEB / P@ssw0rd. Без пароля сайт отвечает 401.',
      recap: ['htpasswd создаёт .htpasswd', 'auth_basic в location', 'curl без пароля — 401'],
      steps: [
        step('Поставьте apache2 ради htpasswd.', ['apt-get install -y apache2'], function (s) { return !!s.packages.apache2; }),
        step('Создайте пользователя WEB.', ['htpasswd -bc /etc/nginx/.htpasswd WEB P@ssw0rd'], function (s) { return /WEB:/.test(file('/etc/nginx/.htpasswd')); }),
        step('Включите auth_basic.', ['echo "auth_basic Restricted area;" >> /etc/nginx/sites-available.d/default.conf'], function (s) { return /auth_basic/.test(file('/etc/nginx/sites-available.d/default.conf')); }),
        step('Укажите файл паролей.', ['echo "auth_basic_user_file /etc/nginx/.htpasswd;" >> /etc/nginx/sites-available.d/default.conf'], function (s) { return /auth_basic_user_file/.test(file('/etc/nginx/sites-available.d/default.conf')); }),
        step('Проверьте конфиг.', ['nginx -t'], function (s, cmd) { return cmd === 'nginx -t'; }),
        step('Перезапустите nginx.', ['systemctl restart nginx'], function (s, cmd) { return /restart nginx/.test(cmd); }),
        step('Проверьте ответ без пароля.', ['curl -sI -H "Host: web.skl-edu.test" http://localhost'], function (s, cmd) { return /curl/.test(cmd) && /web\.skl-edu\.test/.test(cmd); })
      ] },
    { id: 'm2-final', host: 'br-srv', ready: true, title: 'Итоговая проверка', skill: 'Сводка',
      goal: 'В конце модуля 2 сверяют домен, ansible, docker и время.',
      recap: ['samba-tool group listmembers hq', 'ansible all -m ping', 'docker ps', 'chronyc sources'],
      steps: [
        step('Проверьте группу hq.', ['samba-tool group listmembers hq'], function (s, cmd) { return /listmembers hq/.test(cmd); }),
        step('Проверьте ansible.', ['ansible all -m ping'], function (s, cmd) { return cmd === 'ansible all -m ping'; }),
        step('Проверьте docker.', ['docker ps'], function (s, cmd) { return cmd === 'docker ps'; }),
        step('Проверьте время.', ['chronyc sources'], function (s, cmd) { return cmd === 'chronyc sources'; })
      ] },

    { id: 'import-users', host: 'br-srv', ready: true, title: 'Импорт пользователей', skill: 'users.csv',
      goal: 'Пользователей из Users.csv импортируют в домен скриптом. Сначала файл копируют и чистят.',
      recap: ['mount Additional.iso', 'iconv чистит CSV', 'bash /root/import.sh создаёт учётки'],
      steps: [
        step('Смонтируйте образ.', ['mount /dev/sr0 /mnt'], function (s, cmd) { return /mount \/dev\/sr0/.test(cmd); }),
        step('Скопируйте Users.csv.', ['cp /mnt/Users.csv /root/Users.csv'], function (s) { return !!s.nodes['/root/Users.csv'] || !!s.nodes['/mnt/Users.csv']; }),
        step('Очистите CSV.', ['iconv -f UTF-8 -t UTF-8//IGNORE /root/Users.csv > /root/Users_fixed.csv'], function (s) { return !!s.nodes['/root/Users_fixed.csv']; }),
        step('Запишите скрипт импорта.', ['echo "samba-tool user create" > /root/import.sh'], function (s) { return /samba-tool user create/.test(file('/root/import.sh')); }),
        step('Запустите импорт.', ['bash /root/import.sh'], function (s) { return !!s.sambaUsers.imported; }),
        step('Получите билет администратора.', ['kinit Administrator@SKL-EDU.TEST'], function (s, cmd) { return /kinit Administrator/.test(cmd); })
      ] },
    { id: 'gost', host: 'hq-srv', ready: true, title: 'Сертификаты', skill: 'Свой ЦС',
      goal: 'На HQ-SRV поднимают центр сертификации ГОСТ и выпускают сертификаты на 30 дней.',
      recap: ['control openssl-gost enabled', 'gost2012_256', 'сертификат сервера на 30 дней'],
      steps: [
        step('Включите ГОСТ.', ['control openssl-gost enabled'], function (s, cmd) { return cmd === 'control openssl-gost enabled'; }),
        step('Создайте ключ ЦС.', ['openssl genpkey -algorithm gost2012_256 -pkeyopt paramset:TCB -out ca.key'], function (s) { return !!s.nodes['/root/ca.key'] || s.packages.caKey; }),
        step('Выпустите сертификат ЦС.', ['openssl req -new -x509 -md_gost12_256 -days 90 -key ca.key -out ca.crt'], function (s) { return !!s.packages.caCrt; }),
        step('Создайте ключ web.', ['openssl genpkey -algorithm gost2012_256 -pkeyopt paramset:A -out web.skl-edu.test.key'], function (s) { return !!s.packages.webKey; }),
        step('Создайте запрос web.', ['openssl req -new -md_gost12_256 -key web.skl-edu.test.key -out web.skl-edu.test.csr'], function (s) { return !!s.packages.webCsr; }),
        step('Выпустите сертификат web на 30 дней.', ['openssl x509 -req -in web.skl-edu.test.csr -CA ca.crt -CAkey ca.key -CAcreateserial -out web.skl-edu.test.crt -days 30'], function (s) { return !!s.packages.webCrt; }),
        step('Выпустите сертификат docker.', ['openssl x509 -req -in docker.skl-edu.test.csr -CA ca.crt -CAkey ca.key -CAcreateserial -out docker.skl-edu.test.crt -days 30'], function (s) { return !!s.packages.dockerCrt; })
      ] },
    { id: 'https', host: 'isp', ready: true, title: 'Защищённый сайт', skill: 'Прокси по TLS',
      goal: 'На ISP прокси переводят на 443 и подключают сертификаты ГОСТ.',
      recap: ['listen 443 ssl', 'ssl_certificate', 'nginx -t и reload'],
      steps: [
        step('Допишите listen 443 ssl.', ['echo "listen 443 ssl;" >> /etc/nginx/sites-available.d/default.conf'], function (s) { return /listen 443 ssl/.test(file('/etc/nginx/sites-available.d/default.conf')); }),
        step('Подключите сертификат web.', ['echo "ssl_certificate /etc/nginx/web.skl-edu.test.crt;" >> /etc/nginx/sites-available.d/default.conf'], function (s) { return /web\.skl-edu\.test\.crt/.test(file('/etc/nginx/sites-available.d/default.conf')); }),
        step('Подключите ключ web.', ['echo "ssl_certificate_key /etc/nginx/web.skl-edu.test.key;" >> /etc/nginx/sites-available.d/default.conf'], function (s) { return /web\.skl-edu\.test\.key/.test(file('/etc/nginx/sites-available.d/default.conf')); }),
        step('Проверьте конфиг.', ['nginx -t'], function (s, cmd) { return cmd === 'nginx -t'; }),
        step('Перечитайте nginx.', ['systemctl reload nginx'], function (s, cmd) { return /reload nginx/.test(cmd); })
      ] },
    { id: 'cli-trust', host: 'hq-cli', ready: true, title: 'Доверие на клиенте', skill: 'ca.crt',
      goal: 'Клиент должен доверять своему ЦС. Сертификат кладут в anchors и обновляют хранилище.',
      recap: ['update-ca-trust', 'openssl s_client проверяет ГОСТ'],
      steps: [
        step('Обновите доверенные сертификаты.', ['update-ca-trust'], function (s, cmd) { return cmd === 'update-ca-trust'; }),
        step('Проверьте соединение.', ['openssl s_client -connect web.skl-edu.test:443'], function (s, cmd) { return /s_client/.test(cmd); })
      ] },
    { id: 'cups', host: 'hq-srv', ready: true, title: 'Принт-сервер', skill: 'CUPS',
      goal: 'На HQ-SRV ставят cups и cups-pdf, открывают доступ и публикуют PDF-принтер.',
      recap: ['apt-get install cups cups-pdf', 'Allow all', 'systemctl enable --now cups'],
      steps: [
        step('Установите cups.', ['apt-get install -y cups cups-pdf'], function (s) { return !!s.packages.cups; }),
        step('Разрешите доступ.', ['echo "Allow all" >> /etc/cups/cupsd.conf'], function (s) { return /Allow all/.test(file('/etc/cups/cupsd.conf')); }),
        step('Включите cups.', ['systemctl enable --now cups'], function (s) { return s.cups; })
      ] },
    { id: 'cups-cli', host: 'hq-cli', ready: true, title: 'Принтер на клиенте', skill: 'Cups-PDF',
      goal: 'Клиент подключает сетевой PDF-принтер и делает его принтером по умолчанию.',
      recap: ['ipp://hq-srv:631/printers/Cups-PDF'],
      steps: [
        step('Подключите принтер.', ['lpadmin -p Cups-PDF -E -v ipp://hq-srv:631/printers/Cups-PDF'], function (s, cmd) { return /lpadmin/.test(cmd) && /Cups-PDF/.test(cmd); }),
        step('Сделайте его основным.', ['lpoptions -d Cups-PDF'], function (s, cmd) { return cmd === 'lpoptions -d Cups-PDF'; })
      ] },
    { id: 'rsyslog', host: 'hq-srv', ready: true, title: 'Сервер журналов', skill: 'rsyslog',
      goal: 'HQ-SRV собирает warning и выше в /opt, у каждой машины своя папка.',
      recap: ['imudp port 514', '/opt/hq-rtr /opt/br-rtr /opt/br-srv', 'сам себе клиентом не является'],
      steps: [
        step('Установите rsyslog.', ['apt-get install -y rsyslog'], function (s) { return !!s.packages.rsyslog; }),
        step('Создайте каталоги.', ['mkdir -p /opt/hq-rtr'], function (s) { return s.nodes['/opt/hq-rtr'] === 'dir'; }),
        step('Создайте каталог филиала.', ['mkdir -p /opt/br-rtr'], function (s) { return s.nodes['/opt/br-rtr'] === 'dir'; }),
        step('Создайте каталог BR-SRV.', ['mkdir -p /opt/br-srv'], function (s) { return s.nodes['/opt/br-srv'] === 'dir'; }),
        step('Включите приём UDP 514.', ['echo "input(type=\\"imudp\\" port=\\"514\\")" >> /etc/rsyslog.conf'], function (s) { return /514/.test(file('/etc/rsyslog.conf')); }),
        step('Пишите warning в /opt.', ['echo "*.warn /opt/hq-rtr/router.log" >> /etc/rsyslog.conf'], function (s) { return /\/opt\/hq-rtr/.test(file('/etc/rsyslog.conf')); }),
        step('Включите rsyslog.', ['systemctl enable --now rsyslog'], function (s) { return s.rsyslog; })
      ] },
    { id: 'rsyslog-br', host: 'br-srv', ready: true, title: 'Отправка журналов', skill: 'Клиент логов',
      goal: 'BR-SRV отправляет warning на HQ-SRV и проверяет доставку командой logger.',
      recap: ['*.warn @@10.10.100.2:514', 'logger warn'],
      steps: [
        step('Установите rsyslog.', ['apt-get install -y rsyslog'], function (s) { return !!s.packages.rsyslog; }),
        step('Укажите сервер логов.', ['echo "*.warn @@10.10.100.2:514" >> /etc/rsyslog.conf'], function (s) { return /10\.10\.100\.2:514/.test(file('/etc/rsyslog.conf')); }),
        step('Включите rsyslog.', ['systemctl enable --now rsyslog'], function (s) { return s.rsyslog; }),
        step('Отправьте проверку.', ['logger warn attention'], function (s, cmd) { return /logger warn/.test(cmd); })
      ] },
    { id: 'logrotate', host: 'hq-srv', ready: true, title: 'Ротация журналов', skill: 'logrotate',
      goal: 'Логи в /opt крутятся раз в неделю, сжимаются и только от 10 МБ.',
      recap: ['weekly', 'compress', 'minsize 10M'],
      steps: [
        step('Установите logrotate.', ['apt-get install -y logrotate'], function (s) { return !!s.packages.logrotate; }),
        step('Укажите каталоги /opt.', ['echo "/opt/hq-rtr/*.log /opt/br-rtr/*.log /opt/br-srv/*.log" >> /etc/logrotate.conf'], function (s) { return /\/opt\/hq-rtr/.test(file('/etc/logrotate.conf')); }),
        step('Задайте weekly.', ['echo "weekly" >> /etc/logrotate.conf'], function (s) { return /weekly/.test(file('/etc/logrotate.conf')); }),
        step('Включите compress.', ['echo "compress" >> /etc/logrotate.conf'], function (s) { return /compress/.test(file('/etc/logrotate.conf')); }),
        step('Задайте minsize 10M.', ['echo "minsize 10M" >> /etc/logrotate.conf'], function (s) { return /minsize 10M/.test(file('/etc/logrotate.conf')); }),
        step('Проверьте конфиг.', ['logrotate -d /etc/logrotate.conf'], function (s, cmd) { return /logrotate -d/.test(cmd); })
      ] },
    { id: 'monitor', host: 'hq-srv', ready: true, title: 'Мониторинг', skill: 'Grafana',
      goal: 'На HQ-SRV ставят grafana, prometheus и node_exporter. Имя mon.skl-edu.test добавляют в DNS.',
      recap: ['grafana на порту 3000', 'prometheus собирает :9100', 'mon.skl-edu.test → HQ-SRV'],
      steps: [
        step('Установите пакеты мониторинга.', ['apt-get install -y grafana prometheus prometheus-node_exporter'], function (s) { return !!s.packages.grafana; }),
        step('Добавьте цели prometheus.', ['echo "hq-srv:9100 br-srv:9100" >> /etc/prometheus/prometheus.yml'], function (s) { return /br-srv:9100/.test(file('/etc/prometheus/prometheus.yml')); }),
        step('Включите grafana.', ['systemctl enable --now grafana-server'], function (s, cmd) { return /grafana-server/.test(cmd); }),
        step('Включите prometheus.', ['systemctl enable --now prometheus'], function (s, cmd) { return /prometheus/.test(cmd) && !/node/.test(cmd); }),
        step('Включите node_exporter.', ['systemctl enable --now prometheus-node_exporter'], function (s) { return s.grafana; }),
        step('Добавьте mon.skl-edu.test в зону.', ['echo "mon A 10.10.100.2" >> /etc/bind/zone/skl-edu.test.zone'], function (s) { return /mon/.test(file('/etc/bind/zone/skl-edu.test.zone')); })
      ] },
    { id: 'monitor-br', host: 'br-srv', ready: true, title: 'Сбор метрик', skill: 'node_exporter',
      goal: 'На филиале ставят только сборщик метрик.',
      recap: ['prometheus-node_exporter', 'порт 9100'],
      steps: [
        step('Установите node_exporter.', ['apt-get install -y prometheus-node_exporter'], function (s) { return !!s.packages['prometheus-node_exporter']; }),
        step('Включите службу.', ['systemctl enable --now prometheus-node_exporter'], function (s, cmd) { return /prometheus-node_exporter/.test(cmd); })
      ] },
    { id: 'playbook', host: 'br-srv', ready: true, title: 'Плейбук Ansible', skill: 'Инвентаризация',
      goal: 'Плейбук собирает имя и адрес HQ-SRV и HQ-CLI в /etc/ansible/PC-INFO.',
      recap: ['get_hostname_address.yml', 'ansible-playbook', 'отчёты .yml'],
      steps: [
        step('Создайте каталог отчётов.', ['mkdir -p /etc/ansible/PC-INFO'], function (s) { return s.nodes['/etc/ansible/PC-INFO'] === 'dir'; }),
        step('Запишите плейбук.', ['echo "hosts: hq-srv,hq-cli" > /etc/ansible/get_hostname_address.yml'], function (s) { return /hq-srv/.test(file('/etc/ansible/get_hostname_address.yml')); }),
        step('Запустите плейбук.', ['ansible-playbook get_hostname_address.yml'], function (s) { return !!s.packages.playbook; })
      ] },
    { id: 'fail2ban', host: 'hq-srv', ready: true, title: 'Защита SSH', skill: 'fail2ban',
      goal: 'После трёх неудачных входов адрес банят на минуту. Порт SSH на стенде — 2027.',
      recap: ['maxretry = 3', 'bantime = 1m', 'fail2ban-client status sshd'],
      steps: [
        step('Установите fail2ban.', ['apt-get install -y fail2ban iptables'], function (s) { return !!s.packages.fail2ban; }),
        step('Включите jail sshd.', ['echo "enabled = yes" >> /etc/fail2ban/jail.conf'], function (s) { return /enabled = yes/.test(file('/etc/fail2ban/jail.conf')); }),
        step('Укажите порт 2027.', ['echo "port = 2027" >> /etc/fail2ban/jail.conf'], function (s) { return /port = 2027/.test(file('/etc/fail2ban/jail.conf')); }),
        step('Задайте maxretry 3.', ['echo "maxretry = 3" >> /etc/fail2ban/jail.conf'], function (s) { return /maxretry = 3/.test(file('/etc/fail2ban/jail.conf')); }),
        step('Задайте бан на минуту.', ['echo "bantime = 1m" >> /etc/fail2ban/jail.conf'], function (s) { return /bantime = 1m/.test(file('/etc/fail2ban/jail.conf')); }),
        step('Включите fail2ban.', ['systemctl enable --now fail2ban'], function (s) { return s.fail2ban; }),
        step('Проверьте jail.', ['fail2ban-client status sshd'], function (s, cmd) { return cmd === 'fail2ban-client status sshd' && s.fail2ban; })
      ] },
    { id: 'backup', host: 'hq-cli', ready: true, title: 'Хранилище копий', skill: 'Каталог backup',
      goal: 'На узле хранения создают /backup. Планы копирования /etc и базы webdb на стенде собирают уже в консоли Кибер Бэкап.',
      recap: ['mkdir /backup', 'хранилище живёт на HQ-CLI'],
      steps: [
        step('Создайте каталог хранения.', ['mkdir /backup'], function (s) { return s.nodes['/backup'] === 'dir'; }),
        step('Проверьте каталог.', ['ls /backup'], function (s, cmd) { return cmd === 'ls /backup' && s.nodes['/backup'] === 'dir'; })
      ] }
  ];

  const icons = {};
  tasks.forEach(function (task, i) {
    icons[task.id] = String(i + 1);
  });

  function promptText() {
    const s = box();
    if (s.editPath) return '> ';
    const short = s.cwd === '/root' ? '~' : (s.cwd.split('/').pop() || '/');
    return 'root@' + s.hostname + ':' + short + '#';
  }

  function writeFile(path, text, append) {
    const s = box();
    s.nodes[path] = append ? (s.nodes[path] || '') + text : text;
  }

  function markPackages(s, cmd) {
    cmd.replace(/install\s+-y\s+/, '').split(' ').forEach(function (pkg) {
      if (pkg && pkg !== 'apt-get' && pkg !== 'install' && pkg !== '-y' && pkg !== '&&' && pkg !== 'update') s.packages[pkg] = true;
    });
    if (/bind/.test(cmd)) s.packages.bind = true;
    if (/nfs-server/.test(cmd)) s.packages['nfs-server'] = true;
    if (/docker-engine/.test(cmd)) s.packages['docker-engine'] = true;
    if (/lamp-server/.test(cmd)) {
      s.packages['lamp-server'] = true;
      s.nodes['/mnt/web/index.php'] = s.nodes['/mnt/web/index.php'] || '<?php\n$servername = "localhost";\n$username = "webc";\n';
      s.nodes['/mnt/web/dump.sql'] = 'dump\n';
    }
  }

  function runOne(raw) {
    const s = box();
    const cmd = normalize(raw);
    if (s.editPath) {
      if (cmd === '.' || cmd === 'EOF' || cmd === ':wq') {
        s.nodes[s.editPath] = s.editBuf;
        const path = s.editPath;
        s.editPath = '';
        s.editBuf = '';
        return 'Файл ' + path + ' сохранён.';
      }
      s.editBuf += raw + '\n';
      return '';
    }
    if (!cmd) return '';
    if (cmd === 'help') return 'hostname, hostnamectl, ip, ping, echo, cat, apt-get, systemctl, samba-tool, docker, nginx, openssl, help. Длинный файл можно открыть: mcedit путь, строки, затем точка.';
    if (cmd === 'pwd') return s.cwd;
    if (cmd === 'whoami') return 'root';
    if (cmd === 'su' || cmd === 'su -') return '';
    if (cmd === 'hostname') return s.hostname;
    if (cmd === 'hostname -f') return fqdn(s);
    if (cmd.indexOf('hostnamectl set-hostname ') === 0) {
      s.hostname = cmd.slice(25);
      s.nodes['/etc/hostname'] = s.hostname + '\n';
      return '';
    }
    if (cmd === 'exec bash') return '';
    if (cmd === 'reboot') {
      s.hostname = persistName(s) || 'localhost';
      return 'Перезагрузка. Имя из файла: ' + s.hostname;
    }
    if (cmd === 'ip -c a' || cmd === 'ip -c -br a' || cmd === 'ip a') {
      return 'ens3: inet ' + (s.address || (s.id === 'isp' ? '172.16.1.1/28' : 'адрес не задан'));
    }
    if (/^ping\b/.test(cmd)) {
      if (!s.networkUp && s.id !== 'isp' && s.id !== 'hq-cli') return 'Сначала примените сеть.';
      return 'PING ' + cmd.split(' ').pop() + ': 2 packets transmitted, 2 received';
    }
    if (cmd.indexOf('cat ') === 0) {
      const path = cmd.slice(4);
      if (path === '/etc/resolv.conf') return 'search ' + (s.search || 'skl-edu.test') + '\nnameserver ' + (s.dns || '10.10.100.2');
      if (!s.nodes[path]) return 'Нет такого файла';
      return String(s.nodes[path]).replace(/\n$/, '');
    }
    if (cmd.indexOf('mcedit ') === 0 || cmd.indexOf('vim ') === 0) {
      s.editPath = cmd.split(' ')[1];
      s.editBuf = s.nodes[s.editPath] || '';
      return 'Редактор открыт. Пишите строки, для сохранения введите точку.';
    }
    const redir = cmd.match(/^echo\s+(.+?)\s+(>>?)\s+(\S+)$/);
    if (redir) {
      writeFile(redir[3], unquote(redir[1]) + '\n', redir[2] === '>>');
      return '';
    }
    if (cmd.indexOf('sed -i ') === 0) {
      if (/ip_forward/.test(cmd)) s.nodes['/etc/net/sysctl.conf'] = 'net.ipv4.ip_forward = 1\n';
      if (/pool/.test(cmd)) s.nodes['/etc/chrony.conf'] = String(s.nodes['/etc/chrony.conf'] || '').replace(/^pool /m, '#pool ');
      if (/index\.php/.test(cmd)) s.nodes['/var/www/html/index.php'] = String(s.nodes['/var/www/html/index.php'] || '').replace(/webc/g, 'web');
      return '';
    }
    if (cmd === 'sysctl -w net.ipv4.ip_forward=1') { s.ipForward = '1'; return 'net.ipv4.ip_forward = 1'; }
    if (cmd === 'sysctl net.ipv4.ip_forward') return 'net.ipv4.ip_forward = ' + s.ipForward;
    if (cmd.indexOf('iptables ') === 0) { s.nodes['/tmp/iptables.nat'] = (s.nodes['/tmp/iptables.nat'] || '') + cmd + '\n'; return ''; }
    if (cmd.indexOf('iptables-save') === 0) { s.nodes['/etc/sysconfig/iptables'] = s.nodes['/tmp/iptables.nat'] || ''; return ''; }
    const ua = cmd.match(/^useradd\s+(\S+)(?:\s+-u\s+(\d+))?/);
    if (ua) { s.users[ua[1]] = { uid: Number(ua[2] || 1001), password: false, wheel: false }; return ''; }
    if (cmd.indexOf('passwd ') === 0) {
      const name = cmd.split(' ')[1];
      if (!s.users[name]) return 'пользователь не найден';
      s.users[name].password = true;
      return 'пароль обновлён';
    }
    if (/usermod/.test(cmd) && /sshuser/.test(cmd) && s.users.sshuser) { s.users.sshuser.wheel = true; return ''; }
    if (/restart network/.test(cmd)) { applyNetwork(s); return 'network перезапущен'; }
    if (/restart sshd/.test(cmd)) { s.sshPort = lastPort(s.nodes['/etc/openssh/sshd_config']); s.sshRestarted = true; return 'sshd перезапущен'; }
    if (/enable --now bind/.test(cmd)) { s.packages.bindOn = true; return 'bind enabled'; }
    if (/enable --now chronyd/.test(cmd) || /restart chronyd/.test(cmd)) { s.chrony = true; return 'chronyd enabled'; }
    if (/enable --now nfs-server/.test(cmd)) { s.nfs = true; return 'nfs-server enabled'; }
    if (/enable --now samba/.test(cmd)) { s.packages.sambaOn = true; return 'samba enabled'; }
    if (/enable --now docker/.test(cmd)) { s.docker = true; return 'docker enabled'; }
    if (/enable --now httpd2/.test(cmd)) { s.apache = true; return 'httpd2 enabled'; }
    if (/enable --now mariadb/.test(cmd)) return 'mariadb enabled';
    if (/enable --now nginx/.test(cmd) || /restart nginx/.test(cmd) || /reload nginx/.test(cmd)) { s.nginx = true; return 'nginx ok'; }
    if (/enable --now cups/.test(cmd)) { s.cups = true; return 'cups enabled'; }
    if (/enable --now rsyslog/.test(cmd)) { s.rsyslog = true; return 'rsyslog enabled'; }
    if (/enable --now fail2ban/.test(cmd)) { s.fail2ban = true; return 'fail2ban enabled'; }
    if (/enable --now grafana/.test(cmd) || /enable --now prometheus/.test(cmd)) { s.grafana = true; return 'служба включена'; }
    if (/timedatectl set-timezone /.test(cmd)) { s.timezone = cmd.split(' ').pop(); return ''; }
    if (cmd === 'timedatectl') return 'Time zone: ' + s.timezone;
    if (cmd.indexOf('apt-get ') === 0) { markPackages(s, cmd); return 'пакеты установлены'; }
    if (cmd === 'lsblk') return 'sda 10G\nsdb 1G\nsdc 1G\nsr0 1G';
    if (cmd.indexOf('mdadm --create') === 0) { s.raid = true; s.nodes['/proc/mdstat'] = 'md0 : active raid0\n'; return 'md0 started'; }
    if (cmd.indexOf('mdadm --detail --scan') === 0) { s.nodes['/etc/mdadm.conf'] = 'ARRAY /dev/md0\n'; return 'ARRAY /dev/md0'; }
    if (cmd === 'mkfs.ext4 /dev/md0') { s.nodes['/tmp/md0fs'] = 'ext4\n'; return 'ext4 ready'; }
    if (cmd.indexOf('mkdir ') === 0) { s.nodes[cmd.replace('mkdir -p ', '').replace('mkdir ', '')] = 'dir'; return ''; }
    if (cmd === 'mount -av') { s.nodes['/tmp/mounted'] = '/raid\n/mnt/nfs\n'; return 'mounted'; }
    if (cmd.indexOf('mount /dev/sr0') === 0) { s.nodes['/mnt/docker'] = 'dir'; s.nodes['/mnt/Users.csv'] = 'csv\n'; return 'iso mounted'; }
    if (cmd.indexOf('chmod ') === 0) return '';
    if (cmd.indexOf('exportfs') === 0) return 'exporting /raid/nfs';
    if (cmd === 'chronyc sources' || cmd === 'chronyc tracking') { s.chrony = true; return '^* 172.16.1.1 5'; }
    if (cmd.indexOf('samba-tool domain provision') === 0) {
      if (!/SKL-EDU\.TEST/.test(cmd) || !/--domain=SKL-EDU\b/.test(cmd)) return 'Нужны --realm=SKL-EDU.TEST и --domain=SKL-EDU';
      s.samba = true;
      s.nodes['/var/lib/samba/private/krb5.conf'] = 'default_realm = SKL-EDU.TEST\n';
      return 'Domain SKL-EDU.TEST created';
    }
    if (cmd === 'samba-tool domain info 127.0.0.1') return 'Domain: SKL-EDU.TEST';
    if (cmd === 'samba-tool group add hq') { s.sambaUsers.hq = true; return 'Added group hq'; }
    if (cmd.indexOf('samba-tool user add ') === 0) { s.sambaUsers[cmd.split(' ')[3]] = true; return 'User created'; }
    if (cmd.indexOf('samba-tool group addmembers') === 0) { s.sambaUsers.members = true; return 'Added members'; }
    if (cmd === 'samba-tool group listmembers hq') return 'hquser1\nhquser2\nhquser3\nhquser4\nhquser5';
    if (cmd.indexOf('cp ') === 0) {
      const parts = cmd.split(' ');
      s.nodes[parts[2]] = s.nodes[parts[1]] || 'copied\n';
      if (/index\.php/.test(cmd)) s.nodes['/var/www/html/index.php'] = s.nodes['/mnt/web/index.php'] || 'web\n';
      return '';
    }
    if (cmd.indexOf('rm ') === 0) return '';
    if (cmd.indexOf('iconv ') === 0) {
      if (/dump/.test(cmd)) s.nodes['/root/dump_new.sql'] = 'utf8\n';
      if (/Users/.test(cmd)) s.nodes['/root/Users_fixed.csv'] = 'csv\n';
      return '';
    }
    if (cmd.indexOf('mariadb ') === 0) {
      s.packages.webdb = true;
      if (/dump_new/.test(cmd) || /webdb </.test(cmd)) s.packages.dumpIn = true;
      return 'Query OK';
    }
    if (cmd.indexOf('curl ') === 0) return /web\.skl-edu/.test(cmd) ? 'HTTP/1.1 401 Unauthorized' : 'HTTP/1.1 200 OK';
    if (cmd.indexOf('docker load') === 0) {
      s.nodes['/tmp/docker-images'] = (s.nodes['/tmp/docker-images'] || '') + (/mariadb/.test(cmd) ? 'mariadb:latest\n' : 'site:latest\n');
      return 'Loaded image';
    }
    if (cmd === 'docker image ls' || cmd === 'docker ps') return s.nodes['/tmp/docker-images'] || 'testapp\ndb';
    if (cmd.indexOf('docker compose up') === 0) { s.packages.composeUp = true; return 'Started db\nStarted testapp'; }
    if (cmd.indexOf('ovs-vsctl ') === 0) {
      s.nodes['/tmp/ovs'] = (s.nodes['/tmp/ovs'] || '') + cmd + '\n';
      if (/add-br/.test(cmd)) s.nodes['/tmp/ovs'] += 'Bridge hq-sw\n';
      return cmd === 'ovs-vsctl show' ? s.nodes['/tmp/ovs'] : '';
    }
    if (cmd === 'nginx -t') { s.nginx = true; return 'nginx: configuration file test is successful'; }
    if (cmd.indexOf('htpasswd ') === 0) { s.nodes['/etc/nginx/.htpasswd'] = 'WEB:hash\n'; return 'Adding password for user WEB'; }
    if (cmd.indexOf('ln -s ') === 0) return '';
    if (cmd.indexOf('host ') === 0) return cmd.split(' ')[1] + ' has address 10.10.100.2';
    if (cmd.indexOf('nmcli ') === 0) {
      if (/ipv4.dns 10.20.20.2/.test(cmd)) s.dns = '10.20.20.2';
      return 'Wired connection 1:eth0';
    }
    if (cmd === 'control libnss-role' || cmd.indexOf('roleadd ') === 0 || cmd === 'visudo -c') return cmd === 'visudo -c' ? 'parsed OK' : '';
    if (cmd.indexOf('ansible-galaxy ') === 0) return 'collection installed';
    if (cmd === 'ansible all -m ping') return 'HQ-SRV | SUCCESS => pong\nHQ-CLI | SUCCESS => pong\nHQ-RTR | SUCCESS => pong\nBR-RTR | SUCCESS => pong';
    if (cmd.indexOf('ansible-playbook') === 0) { s.packages.playbook = true; s.nodes['/etc/ansible/PC-INFO/hq-srv.yml'] = 'ok\n'; return 'PLAY RECAP ok'; }
    if (cmd.indexOf('bash /root/import.sh') === 0) { s.sambaUsers.imported = true; return 'users imported'; }
    if (cmd.indexOf('kinit ') === 0) return 'билет получен';
    if (cmd.indexOf('openssl genpkey') === 0) {
      if (/ca\.key/.test(cmd)) s.packages.caKey = true;
      if (/web\.skl-edu/.test(cmd)) s.packages.webKey = true;
      return '';
    }
    if (cmd.indexOf('openssl req ') === 0) {
      if (/ca\.crt/.test(cmd)) s.packages.caCrt = true;
      if (/web\.skl-edu\.test\.csr/.test(cmd)) s.packages.webCsr = true;
      return '';
    }
    if (cmd.indexOf('openssl x509 ') === 0) {
      if (/web\.skl-edu\.test\.crt/.test(cmd)) s.packages.webCrt = true;
      if (/docker\.skl-edu\.test\.crt/.test(cmd)) s.packages.dockerCrt = true;
      return 'certificate ready';
    }
    if (cmd === 'control openssl-gost enabled' || cmd === 'update-ca-trust') return '';
    if (cmd.indexOf('openssl s_client') === 0) return 'Cipher: GOST2012-KUZNYECHIK';
    if (cmd.indexOf('lpadmin ') === 0 || cmd.indexOf('lpoptions ') === 0) return '';
    if (cmd.indexOf('logger ') === 0) return '';
    if (cmd.indexOf('logrotate ') === 0) return 'rotating /opt logs';
    if (cmd.indexOf('fail2ban-client ') === 0) return 'Status for the jail: sshd';
    if (cmd.indexOf('touch ') === 0) { s.nodes[cmd.slice(6)] = '\n'; return ''; }
    if (cmd.indexOf('ls ') === 0) return s.nodes[cmd.slice(3)] === 'dir' ? '' : 'нет каталога';
    if (cmd.indexOf('systemctl ') === 0) return '';
    return cmd.split(' ')[0] + ': команда не поддерживается в тренажёре. help — список.';
  }

  function run(raw) {
    const s = box();
    if (s.editPath) return runOne(raw);
    const parts = String(raw || '').split(/\s*&&\s*/);
    if (parts.length === 1) return runOne(raw);
    return parts.map(runOne).filter(Boolean).join('\n');
  }

  window.TrainerApp = {
    id: 'bash-v7',
    tasks: tasks,
    icons: icons,
    cheatSheet: [
      'hostnamectl set-hostname hq-srv.skl-edu.test',
      'echo "HOSTNAME=hq-srv.skl-edu.test" > /etc/sysconfig/network',
      'systemctl restart network',
      'echo "Port 2027" >> /etc/openssh/sshd_config',
      'timedatectl set-timezone Europe/Moscow',
      'docker compose up -d',
      'samba-tool domain provision ...',
      'ansible all -m ping'
    ],
    commandHelp: {
      'hostname -f': 'Показывает полное имя машины вместе с доменом. Так проверяют, что сервер называется hq-srv.skl-edu.test, а не просто коротким именем.',
      'hostnamectl set-hostname': 'Задаёт новое имя машины. Без этого узлы стенда нельзя отличить друг от друга.',
      'hostname': 'Показывает короткое имя машины. С этой команды начинают осмотр: видно, как сервер называется прямо сейчас.',
      'ip -c -br a': 'Коротко показывает сетевые адреса. Удобно быстро сверить, какой адрес уже стоит на интерфейсе.',
      'ip -c a': 'Показывает адреса и состояние сетевых интерфейсов. Нужна, чтобы увидеть, получила ли машина адрес.',
      'exec bash': 'Перезапускает оболочку. После смены имени приглашение терминала обновляется только так.',
      'echo "HOSTNAME=': 'Записывает имя в файл /etc/sysconfig/network. Без этой строки после перезагрузки имя снова станет localhost.',
      'echo "10.10.100.2/27"': 'Записывает адрес сервера головного офиса. Этот адрес нужен, чтобы к машине можно было обратиться по сети.',
      'echo "10.20.20.2/28"': 'Записывает адрес сервера филиала. Без адреса филиал не увидит остальные узлы.',
      'echo "default via': 'Записывает шлюз по умолчанию. Через него машина выходит в другие сети.',
      'echo "nameserver 10.10.100.2"': 'Указывает DNS головного офиса. По нему машина узнаёт адреса по именам.',
      'echo "nameserver 77.88.8.8"': 'Добавляет запасной DNS. Если свой сервер имён не ответит, машина спросит этот.',
      'echo "nameserver 127.0.0.1"': 'Ставит контроллер домена спрашивать DNS у самого себя. Для Samba это обязательно.',
      'echo "search skl-edu.test"': 'Добавляет учебный домен в поиск имён. Тогда короткое имя само дополняется до полного.',
      'echo "Port 2027"': 'Дописывает порт SSH. На стенде удалённый вход идёт не на 22, а на 2027.',
      'echo "AllowUsers sshuser"': 'Разрешает вход по SSH только пользователю sshuser. Остальным учёткам вход закрыт.',
      'echo "MaxAuthTries 2"': 'Ограничивает число попыток пароля. После двух ошибок сервер обрывает вход.',
      'echo "Authorized access only"': 'Создаёт текст предупреждения, который SSH показывает перед входом.',
      'echo "Banner /etc/openssh/banner"': 'Подключает файл баннера к SSH. Без этой строки предупреждение не появится.',
      'echo "sshuser ALL=': 'Разрешает sshuser выполнять sudo без пароля. Так учётку используют для настройки сервера.',
      'echo "listen-on': 'Говорит DNS, на каких адресах слушать запросы. Сервер должен отвечать и себе, и сети.',
      'echo "forward only;"': 'Заставляет DNS не искать имена самому, а пересылать неизвестные запросы дальше.',
      'echo "forwarders': 'Указывает, куда пересылать запросы, которых нет в своей зоне.',
      'echo "allow-query': 'Разрешает клиентам спрашивать этот DNS. Без этого служба отвечает только себе.',
      'echo "/raid/nfs': 'Открывает каталог /raid/nfs для сети клиентов. Так общую папку можно смонтировать с другой машины.',
      'echo "/dev/md0 /raid': 'Прописывает массив в fstab, чтобы /raid поднимался после перезагрузки.',
      'echo "10.10.100.2:/raid/nfs': 'Прописывает сетевую папку сервера в fstab клиента.',
      'echo "server ntp5': 'Указывает внешний сервер времени, от которого ISP берёт точные часы.',
      'echo "server 172.16.1.1': 'Указывает ISP головного офиса как источник времени.',
      'echo "server 172.16.2.1': 'Указывает ISP филиала как источник времени.',
      'echo "local stratum 5"': 'Делает ISP запасным сервером времени, даже если внешний источник недоступен.',
      'echo "allow 0.0.0.0/0"': 'Разрешает другим машинам брать время у этого сервера.',
      'echo "HQ-SRV': 'Добавляет сервер головного офиса в список машин Ansible.',
      'echo "HQ-CLI': 'Добавляет клиент головного офиса в список машин Ansible.',
      'echo "HQ-RTR': 'Добавляет маршрутизатор головного офиса в список Ansible.',
      'echo "BR-RTR': 'Добавляет маршрутизатор филиала в список Ansible.',
      'echo "host_key_checking = False"': 'Отключает проверку ключа SSH. На учебном стенде Ansible иначе остановится на первом подключении.',
      'echo "container_name: db"': 'Начинает файл compose: контейнер базы будет называться db.',
      'echo "image: mariadb:latest"': 'Указывает, из какого образа собирать контейнер базы.',
      'echo "container_name: testapp"': 'Добавляет в compose контейнер приложения testapp.',
      'echo "8080:8000"': 'Публикует приложение наружу: порт 8080 снаружи ведёт на 8000 внутри контейнера.',
      'echo "server_name web.skl-edu.test;"': 'Говорит прокси, что запросы на web.skl-edu.test относятся к сайту головного офиса.',
      'echo "server_name docker.skl-edu.test;"': 'Говорит прокси, что docker.skl-edu.test ведёт на приложение филиала.',
      'echo "proxy_pass http://172.16.1.2:8080;"': 'Пересылает запросы сайта на опубликованный порт головного офиса.',
      'echo "proxy_pass http://172.16.2.2:8080;"': 'Пересылает запросы docker-сайта на опубликованный порт филиала.',
      'echo "172.16.1.1 web.skl-edu.test"': 'Прописывает имя сайта в hosts клиента, чтобы открывать его без DNS.',
      'echo "172.16.2.1 docker.skl-edu.test"': 'Прописывает имя docker-сайта в hosts клиента.',
      'echo "auth_basic Restricted area;"': 'Включает запрос логина и пароля на сайте.',
      'echo "auth_basic_user_file': 'Указывает файл, где лежат логин и пароль для входа на сайт.',
      'echo "samba-tool user create"': 'Кладёт в скрипт команду создания пользователей домена.',
      'echo "listen 443 ssl;"': 'Включает защищённый сайт на порту 443.',
      'echo "ssl_certificate /etc/nginx/web.skl-edu.test.crt;"': 'Подключает сертификат сайта к nginx.',
      'echo "ssl_certificate_key /etc/nginx/web.skl-edu.test.key;"': 'Подключает закрытый ключ сертификата.',
      'echo "Allow all"': 'Разрешает клиентам подключаться к серверу печати.',
      'echo "input(type=': 'Включает приём журналов по сети на порту 514.',
      'echo "*.warn /opt/hq-rtr/router.log"': 'Пишет важные сообщения маршрутизатора в отдельный файл.',
      'echo "*.warn @@10.10.100.2:514"': 'Отправляет важные журналы филиала на сервер логов.',
      'echo "/opt/hq-rtr/*.log': 'Указывает logrotate, какие файлы журналов крутить.',
      'echo "weekly"': 'Задаёт ротацию журналов раз в неделю.',
      'echo "compress"': 'Сжимает старые журналы, чтобы они занимали меньше места.',
      'echo "minsize 10M"': 'Крутит журнал только когда файл стал больше 10 МБ.',
      'echo "hq-srv:9100 br-srv:9100"': 'Говорит Prometheus, с каких машин снимать метрики.',
      'echo "mon A 10.10.100.2"': 'Добавляет имя мониторинга в зону DNS.',
      'echo "hosts: hq-srv,hq-cli"': 'Записывает, на каких машинах запускать плейбук.',
      'echo "enabled = yes"': 'Включает защиту SSH в fail2ban.',
      'echo "port = 2027"': 'Говорит fail2ban следить за учебным портом SSH.',
      'echo "maxretry = 3"': 'Банит адрес после трёх неудачных входов.',
      'echo "bantime = 1m"': 'Держит бан одну минуту.',
      'echo "Cmnd_Alias SHELLCMD': 'Собирает короткий список команд, которые можно запускать через sudo.',
      'echo "WHEEL_USERS ALL=': 'Разрешает группе wheel только команды из этого списка.',
      'echo ': 'Записывает строку в файл. Так на Linux сохраняют настройки, которые должны пережить перезагрузку.',
      'systemctl restart network': 'Перезапускает сеть, чтобы записанный адрес, шлюз и DNS начали работать.',
      'systemctl restart sshd': 'Перезапускает SSH, чтобы новый порт и ограничения вступили в силу.',
      'systemctl restart nginx': 'Перезапускает nginx после правки сайта.',
      'systemctl reload nginx': 'Перечитывает настройки nginx без полной остановки сайта.',
      'systemctl enable --now': 'Включает службу сразу и делает так, чтобы она поднималась после перезагрузки.',
      'systemctl': 'Управляет службой: запускает, останавливает или проверяет её.',
      'ping ': 'Проверяет, отвечает ли другой узел по сети.',
      'sed -i': 'Меняет строку прямо в файле, не открывая редактор.',
      'sysctl -w net.ipv4.ip_forward=1': 'Включает пересылку пакетов прямо сейчас. Без этого ISP не выпустит сети наружу.',
      'sysctl net.ipv4.ip_forward': 'Показывает, включена ли пересылка пакетов.',
      'iptables-save': 'Сохраняет правила фильтра, чтобы они не пропали после перезагрузки.',
      'iptables ': 'Добавляет правило NAT. MASQUERADE подменяет внутренние адреса адресом выхода в интернет.',
      'useradd sshuser': 'Создаёт пользователя sshuser с нужным номером UID.',
      'passwd sshuser': 'Задаёт пароль пользователю sshuser.',
      'usermod -aG wheel sshuser': 'Добавляет sshuser в группу wheel, которой разрешён sudo.',
      'reboot': 'Перезагружает машину. Так проверяют, что имя и настройки сохранились.',
      'su -': 'Переключает обычного пользователя на root. На клиенте без этого имя не сменить.',
      'su': 'Переключает обычного пользователя на root.',
      'cat /etc/resolv.conf': 'Показывает, какие DNS сейчас использует машина.',
      'cat /etc/bind/zone/skl-edu.test.zone': 'Показывает прямую зону DNS: какие имена уже есть у домена.',
      'cat /proc/mdstat': 'Показывает состояние дискового массива.',
      'cat ': 'Печатает содержимое файла.',
      'ovs-vsctl add-br': 'Создаёт виртуальный коммутатор.',
      'ovs-vsctl add-port': 'Добавляет порт в коммутатор и при необходимости вешает на него VLAN.',
      'ovs-vsctl show': 'Показывает, как собран виртуальный коммутатор.',
      'timedatectl set-timezone': 'Ставит часовой пояс Europe/Moscow.',
      'timedatectl': 'Показывает текущие дату, время и часовой пояс.',
      'lsblk': 'Показывает диски. Перед RAID нужно увидеть sdb и sdc.',
      'apt-get install': 'Устанавливает пакеты, без которых служба на машине не появится.',
      'host hq-srv.skl-edu.test': 'Спрашивает DNS, какой адрес у имени сервера.',
      'host skl-edu.test': 'Проверяет, отвечает ли DNS на имя учебного домена.',
      'host ': 'Спрашивает DNS про указанное имя.',
      'rm -f /etc/samba/smb.conf': 'Удаляет старый файл Samba, чтобы контроллер собрал настройки заново.',
      'rm -f /var/www/html/index.html': 'Убирает стандартную страницу, чтобы открылся учебный сайт.',
      'rm -f': 'Удаляет файл.',
      'samba-tool domain provision': 'Создаёт контроллер домена: realm, NetBIOS-имя и свой DNS.',
      'samba-tool domain info': 'Показывает, что контроллер домена отвечает.',
      'samba-tool group addmembers': 'Добавляет пользователей в группу домена.',
      'samba-tool group listmembers': 'Показывает, кто состоит в группе.',
      'samba-tool group add': 'Создаёт группу в домене.',
      'samba-tool user add': 'Создаёт пользователя домена с паролем.',
      'cp /var/lib/samba/private/krb5.conf': 'Кладёт настройки Kerberos туда, где их ищет система.',
      'cp /mnt/web/index.php': 'Копирует страницу сайта в каталог веб-сервера.',
      'cp /mnt/web/dump.sql': 'Копирует дамп базы, чтобы потом его импортировать.',
      'cp /mnt/Users.csv': 'Копирует список пользователей с образа.',
      'cp ': 'Копирует файл.',
      'nmcli -t -f NAME,DEVICE con show --active': 'Показывает активное сетевое соединение клиента.',
      'nmcli con mod': 'Меняет DNS клиента на адрес контроллера домена.',
      'nmcli con up': 'Поднимает соединение, чтобы новые DNS начали работать.',
      'nmcli ': 'Управляет сетевым соединением клиента.',
      'control libnss-role enabled': 'Включает роли, чтобы группа домена могла получать локальные права.',
      'control libnss-role': 'Включает роли, чтобы группа домена могла получать локальные права.',
      'control openssl-gost enabled': 'Включает поддержку ГОСТ в OpenSSL.',
      'roleadd hq wheel': 'Связывает группу домена hq с локальной группой wheel.',
      'visudo -c': 'Проверяет, что файл sudoers записан без ошибок.',
      'mdadm --create': 'Собирает два диска в массив RAID 0.',
      'mdadm --detail --scan': 'Сохраняет описание массива, чтобы он собрался после перезагрузки.',
      'mkfs.ext4 /dev/md0': 'Создаёт файловую систему на массиве.',
      'mkdir -p /mnt/nfs': 'Создаёт каталог, куда клиент смонтирует общую папку.',
      'mkdir -p /opt/': 'Создаёт каталог для журналов конкретной машины.',
      'mkdir -p /etc/ansible/PC-INFO': 'Создаёт каталог для отчётов плейбука.',
      'mkdir /raid/nfs': 'Создаёт каталог общей папки на массиве.',
      'mkdir /raid': 'Создаёт точку монтирования массива.',
      'mkdir /backup': 'Создаёт каталог, куда будут складываться резервные копии.',
      'mkdir ': 'Создаёт каталог.',
      'mount -av': 'Монтирует всё, что прописано в fstab.',
      'mount /dev/sr0': 'Подключает образ диска, с которого берут файлы сайта, контейнеров или пользователей.',
      'mount ': 'Подключает диск или образ к каталогу.',
      'exportfs -arv': 'Публикует список общих папок NFS.',
      'chmod -R 777 /mnt/nfs': 'Открывает клиенту запись в смонтированную папку.',
      'chmod 777 /raid/nfs': 'Открывает запись в общую папку на сервере.',
      'chmod ': 'Меняет права на каталог или файл.',
      'touch /mnt/nfs/test.txt': 'Создаёт проверочный файл в общей папке. Если файл появился, монтирование работает.',
      'chronyc sources': 'Показывает, откуда машина берёт время и синхронизировалась ли она.',
      'ansible-galaxy collection install ansible.netcommon': 'Ставит общую коллекцию Ansible для сетевых устройств.',
      'ansible-galaxy collection install cisco.ios': 'Ставит коллекцию Ansible для команд маршрутизатора.',
      'ansible all -m ping': 'Проверяет, что Ansible достучался до всех машин из списка.',
      'ansible-playbook': 'Запускает плейбук и собирает отчёт по машинам.',
      'docker load': 'Загружает готовый образ контейнера из файла.',
      'docker compose up -d': 'Запускает контейнеры из compose в фоне.',
      'docker ps': 'Показывает запущенные контейнеры.',
      'curl -sI http://localhost:8080': 'Проверяет, отвечает ли приложение на порту 8080.',
      'curl http://172.16.1.2:8080': 'Проверяет сайт головного офиса снаружи, через опубликованный порт.',
      'curl http://172.16.2.2:8080': 'Проверяет сайт филиала снаружи.',
      'curl -sI -H': 'Проверяет ответ сайта без пароля: без входа должен прийти отказ.',
      'curl -s http://localhost': 'Проверяет, открывается ли сайт на самой машине.',
      'curl ': 'Запрашивает страницу или заголовки сайта.',
      'mariadb -u root -e': 'Создаёт базу webdb и пользователя web с правами на эту базу.',
      'mariadb -u web': 'Загружает дамп в базу сайта.',
      'iconv -f UTF-16LE': 'Переводит дамп в UTF-8, иначе база не примет файл.',
      'iconv -f UTF-8': 'Чистит CSV от битых символов перед импортом пользователей.',
      'sed -i -E': 'Меняет имя пользователя базы в файле сайта.',
      'ln -s /etc/nginx/sites-available.d/default.conf': 'Включает сайт nginx, создавая ссылку на его конфиг.',
      'nginx -t': 'Проверяет конфиг nginx до перезапуска.',
      'htpasswd -bc': 'Создаёт файл с логином и паролем для входа на сайт.',
      'bash /root/import.sh': 'Запускает скрипт, который создаёт пользователей из CSV.',
      'kinit Administrator@SKL-EDU.TEST': 'Получает билет администратора домена. Так проверяют, что Kerberos работает.',
      'openssl genpkey -algorithm gost2012_256 -pkeyopt paramset:TCB': 'Создаёт ключ центра сертификации ГОСТ.',
      'openssl genpkey': 'Создаёт ключ для сертификата сайта.',
      'openssl req -new -x509': 'Выпускает самоподписанный сертификат центра сертификации.',
      'openssl req -new': 'Создаёт запрос на сертификат сайта.',
      'openssl x509 -req': 'Подписывает запрос и выпускает сертификат сайта на нужный срок.',
      'openssl s_client': 'Проверяет защищённое соединение и какой шифр использует сайт.',
      'update-ca-trust': 'Обновляет список сертификатов, которым клиент доверяет.',
      'lpadmin ': 'Подключает сетевой принтер на клиенте.',
      'lpoptions -d Cups-PDF': 'Делает PDF-принтер принтером по умолчанию.',
      'logger warn attention': 'Пишет проверочное сообщение в журнал, чтобы увидеть, дошло ли оно до сервера логов.',
      'logrotate -d': 'Показывает, как logrotate обработает журналы, ничего не меняя.',
      'fail2ban-client status sshd': 'Показывает, работает ли защита SSH.',
      'ls /backup': 'Проверяет, что каталог хранения копий создан.',
      'ls ': 'Показывает содержимое каталога.',
      'help': 'Показывает короткий список команд, которые понимает тренажёр.',
      'clear': 'Очищает окно терминала.'
    },
    facts: function (task) {
      const s = hosts[task.host];
      return [
        { label: 'Узел', value: HOST_LABEL[task.host] },
        { label: 'Имя', value: s.hostname, done: s.hostname !== 'localhost' },
        { label: 'Файл', value: persistName(s), done: persistName(s) !== 'localhost' },
        { label: 'Адрес', value: s.address || 'не задан', done: !!s.address }
      ];
    },
    place: function (task) { return HOST_LABEL[task.host] || 'Linux'; },
    prompt: promptText,
    intro: function (task) {
      return 'Сейчас ' + HOST_LABEL[task.host] + '. Команды из практикума и мануала стенда. Tab дополняет, help показывает список.';
    },
    enter: function (task) {
      activeId = task.host;
      if (task.ready) seedReady(hosts[task.host]);
    },
    run: run,
    complete: function (value) {
      const vocab = ['hostname', 'hostname -f', 'hostnamectl set-hostname', 'exec bash', 'ip -c a', 'systemctl restart network', 'timedatectl set-timezone Europe/Moscow', 'ansible all -m ping', 'docker compose up -d'];
      const raw = String(value || '');
      const hits = vocab.filter(function (item) { return item.indexOf(raw) === 0 && item !== raw; });
      return hits.length === 1 ? hits[0] : null;
    },
    snapshot: function () { return JSON.parse(JSON.stringify({ hosts: hosts, activeId: activeId })); },
    restore: function (data) {
      if (!data || !data.hosts) return;
      Object.keys(hosts).forEach(function (key) {
        if (data.hosts[key]) hosts[key] = data.hosts[key];
      });
      if (data.activeId && hosts[data.activeId]) activeId = data.activeId;
    },
    stepOk: function (taskIndex, stepIndex, raw) {
      activeId = tasks[taskIndex].host;
      return tasks[taskIndex].steps[stepIndex].check(box(), normalize(raw));
    },
    reset: function (task) {
      hosts[task.host] = blank(task.host);
      if (task.host === 'hq-cli') {
        hosts[task.host].address = '10.10.200.8/28';
        hosts[task.host].gateway = '10.10.200.1';
        hosts[task.host].dns = '10.10.100.2';
        hosts[task.host].search = 'skl-edu.test';
        hosts[task.host].networkUp = true;
      }
      if (task.host === 'isp') {
        hosts[task.host].nodes['/etc/net/ifaces/ens3/ipv4address'] = '172.16.1.1/28\n';
        hosts[task.host].address = '172.16.1.1/28';
        hosts[task.host].networkUp = true;
      }
      if (task.ready) seedReady(hosts[task.host]);
    }
  };
})();
