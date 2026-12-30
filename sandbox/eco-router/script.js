(function () {
  function fresh(id) {
    return {
      id: id,
      hostname: id === 'hq-rtr' ? 'HQ-RTR' : 'BR-RTR',
      mode: 'user',
      iface: '',
      port: '',
      si: '',
      domain: '',
      nameserver: '',
      ifaces: {},
      links: {},
      encaps: {},
      rewrites: {},
      route: '',
      user: '',
      password: '',
      role: '',
      tunnelAddr: '',
      tunnelSrc: '',
      tunnelDst: '',
      ospf: false,
      ospfPassiveDefault: false,
      ospfNoPassive: [],
      ospfNets: [],
      ospfAuth: false,
      ospfKeys: {},
      ospfIfAuth: {},
      natOutside: [],
      natInside: [],
      natPool: '',
      natRule: false,
      natStatic: [],
      dhcpPool: '',
      dhcpRange: '',
      dhcpMask: '',
      dhcpGw: '',
      dhcpDns: '',
      dhcpDomain: '',
      dhcpOn: '',
      tz: '',
      ntpServer: '',
      securityNone: false,
      saved: false,
      ikeOn: false,
      ipsecProfile: false,
      ipsecKey: '',
      cryptoMap: false,
      fmap: {},
      tunnelMtu: '',
      tunnelFilter: '',
      rsyslog: '',
      lastShow: ''
    };
  }

  const devices = {
    'hq-rtr': fresh('hq-rtr'),
    'br-rtr': fresh('br-rtr')
  };

  let activeId = 'hq-rtr';

  function box() { return devices[activeId]; }

  function step(text, hints, check) {
    return { text: text, hints: hints, check: check };
  }

  function hasAddr(s, name, addr) {
    return s.ifaces[name] === addr;
  }

  function linked(s, si, iface) {
    return s.links[si] === iface;
  }

  function seedHq(s) {
    if (s.hostname === 'hq-rtr' && s.ifaces.isp) return;
    s.hostname = 'hq-rtr';
    s.domain = 'au-team.irpo';
    s.nameserver = '10.10.100.2';
    s.ifaces = { isp: '172.16.1.2/28', vl100: '10.10.100.1/27', vl200: '10.10.200.1/28', vl999: '10.10.30.1/29' };
    s.links = { 'ge0/isp': 'isp', 'ge1/vl100': 'vl100', 'ge1/vl200': 'vl200', 'ge1/vl999': 'vl999' };
    s.encaps = { 'ge0/isp': 'encapsulation untagged', 'ge1/vl100': 'encapsulation dot1q 100 exact', 'ge1/vl200': 'encapsulation dot1q 200 exact', 'ge1/vl999': 'encapsulation dot1q 999 exact' };
    s.rewrites = { 'ge1/vl100': true, 'ge1/vl200': true, 'ge1/vl999': true };
    s.route = '172.16.1.1';
    s.user = 'net_admin';
    s.password = 'P@ssw0rd';
    s.role = 'admin';
    s.tunnelAddr = '10.10.10.1/30';
    s.tunnelSrc = '172.16.1.2';
    s.tunnelDst = '172.16.2.2';
    s.ospf = true;
    s.ospfPassiveDefault = true;
    s.ospfNoPassive = ['tunnel.0'];
    s.ospfNets = ['10.10.10.0/30', '10.10.100.0/27', '10.10.200.0/28', '10.10.30.0/29'];
    s.ospfAuth = true;
    s.ospfKeys = { 'tunnel.0': 'P@ssw0rd' };
    s.natOutside = ['isp'];
    s.natInside = ['vl100', 'vl200', 'vl999'];
    s.natPool = 'HQ 10.10.30.1-10.10.200.14';
    s.natRule = true;
    s.dhcpPool = 'VLAN200';
    s.dhcpRange = '10.10.200.2-10.10.200.14';
    s.dhcpMask = '28';
    s.dhcpGw = '10.10.200.1';
    s.dhcpDns = '10.10.100.2';
    s.dhcpDomain = 'au-team.irpo';
    s.dhcpOn = 'vl200';
    s.tz = 'utc+3';
    s.mode = 'user';
  }

  function seedBr(s) {
    if (s.hostname === 'br-rtr' && s.ifaces.isp) return;
    s.hostname = 'br-rtr';
    s.domain = 'au-team.irpo';
    s.nameserver = '10.10.100.2';
    s.ifaces = { isp: '172.16.2.2/28', fw: '10.20.10.1/30' };
    s.links = { 'ge0/isp': 'isp', 'ge1/fw': 'fw' };
    s.encaps = { 'ge0/isp': 'encapsulation untagged', 'ge1/fw': 'encapsulation untagged' };
    s.route = '172.16.2.1';
    s.user = 'net_admin';
    s.password = 'P@ssw0rd';
    s.role = 'admin';
    s.tunnelAddr = '10.10.10.2/30';
    s.tunnelSrc = '172.16.2.2';
    s.tunnelDst = '172.16.1.2';
    s.ospf = true;
    s.ospfPassiveDefault = true;
    s.ospfNoPassive = ['tunnel.0', 'fw'];
    s.ospfNets = ['10.10.10.0/30', '10.20.10.0/30'];
    s.ospfAuth = true;
    s.ospfKeys = { 'tunnel.0': 'P@ssw0rd', fw: 'P@ssw0rd' };
    s.natOutside = ['isp'];
    s.natInside = ['fw'];
    s.natPool = 'BR 10.20.10.1-10.20.30.6';
    s.natRule = true;
    s.tz = 'utc+3';
    s.mode = 'user';
  }

  const tasks = [
    {
      id: 'hq-start', host: 'hq-rtr', ready: false,
      title: 'Вход HQ-RTR', skill: 'Имя и домен',
      goal: 'Консоль начинается с HQ-RTR>. Сначала enable, затем configure terminal. Имя, домен au-team.irpo и DNS 10.10.100.2 задают тремя отдельными командами.',
      recap: ['enable открывает #, configure terminal — настройку.', 'Домен из мануала: au-team.irpo.', 'DNS головного офиса: 10.10.100.2.'],
      steps: [
        step('Войдите в привилегированный режим: enable.', ['enable'], function (s, cmd) { return cmd === 'enable' && s.mode !== 'user'; }),
        step('Откройте настройку: configure terminal.', ['configure terminal'], function (s) { return s.mode !== 'user' && s.mode !== 'priv'; }),
        step('Задайте имя hq-rtr.', ['hostname hq-rtr'], function (s) { return s.hostname === 'hq-rtr'; }),
        step('Задайте домен au-team.irpo.', ['ip domain-name au-team.irpo'], function (s) { return s.domain === 'au-team.irpo'; }),
        step('Укажите DNS 10.10.100.2.', ['ip name-server 10.10.100.2'], function (s) { return s.nameserver === '10.10.100.2'; }),
        step('Сохраните конфигурацию: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.domain === 'au-team.irpo'; })
      ]
    },
    {
      id: 'hq-addr', host: 'hq-rtr', ready: false,
      title: 'Адреса HQ-RTR', skill: 'IPv4',
      goal: 'Четыре адреса: isp 172.16.1.2/28, vl100 10.10.100.1/27, vl200 10.10.200.1/28, vl999 10.10.30.1/29. На каждый интерфейс: interface, ip address, exit.',
      recap: ['Адрес назначают только внутри interface.', 'После ip address выходят командой exit.'],
      steps: [
        step('Откройте interface isp.', ['interface isp'], function (s) { return s.mode === 'if' && s.iface === 'isp'; }),
        step('Назначьте 172.16.1.2/28.', ['ip address 172.16.1.2/28'], function (s) { return hasAddr(s, 'isp', '172.16.1.2/28'); }),
        step('Выйдите из isp.', ['exit'], function (s) { return hasAddr(s, 'isp', '172.16.1.2/28') && s.mode !== 'if'; }),
        step('Откройте interface vl100.', ['interface vl100'], function (s) { return s.mode === 'if' && s.iface === 'vl100'; }),
        step('Назначьте 10.10.100.1/27.', ['ip address 10.10.100.1/27'], function (s) { return hasAddr(s, 'vl100', '10.10.100.1/27'); }),
        step('Выйдите из vl100.', ['exit'], function (s) { return hasAddr(s, 'vl100', '10.10.100.1/27') && s.mode !== 'if'; }),
        step('Откройте interface vl200.', ['interface vl200'], function (s) { return s.mode === 'if' && s.iface === 'vl200'; }),
        step('Назначьте 10.10.200.1/28.', ['ip address 10.10.200.1/28'], function (s) { return hasAddr(s, 'vl200', '10.10.200.1/28'); }),
        step('Выйдите из vl200.', ['exit'], function (s) { return hasAddr(s, 'vl200', '10.10.200.1/28') && s.mode !== 'if'; }),
        step('Откройте interface vl999.', ['interface vl999'], function (s) { return s.mode === 'if' && s.iface === 'vl999'; }),
        step('Назначьте 10.10.30.1/29.', ['ip address 10.10.30.1/29'], function (s) { return hasAddr(s, 'vl999', '10.10.30.1/29'); }),
        step('Выйдите из vl999.', ['exit'], function (s) { return hasAddr(s, 'vl999', '10.10.30.1/29') && s.mode !== 'if'; })
      ]
    },
    {
      id: 'hq-ports', host: 'hq-rtr', ready: false,
      title: 'Порты HQ-RTR', skill: 'VLAN и порты',
      goal: 'ge0 без тега смотрит к ISP. ge1 — транк VLAN 100, 200 и 999. В конце write memory и show ip interface brief.',
      recap: ['На ge0: encapsulation untagged.', 'На ge1: encapsulation dot1q, rewrite pop 1, connect ip interface.', 'Проверка: show ip interface brief.'],
      steps: [
        step('Откройте port ge0.', ['port ge0'], function (s) { return s.port === 'ge0' && (s.mode === 'port' || s.mode === 'si'); }),
        step('Создайте service-instance ge0/isp.', ['service-instance ge0/isp'], function (s) { return s.si === 'ge0/isp' && s.mode === 'si'; }),
        step('Задайте encapsulation untagged.', ['encapsulation untagged'], function (s) { return s.encaps['ge0/isp'] === 'encapsulation untagged'; }),
        step('Подключите connect ip interface isp.', ['connect ip interface isp'], function (s) { return linked(s, 'ge0/isp', 'isp'); }),
        step('Откройте port ge1.', ['Сначала exit, затем port ge1.', 'exit', 'port ge1'], function (s) { return s.port === 'ge1' && (s.mode === 'port' || s.mode === 'si'); }),
        step('Создайте service-instance ge1/vl100.', ['service-instance ge1/vl100'], function (s) { return s.si === 'ge1/vl100' && s.mode === 'si'; }),
        step('Повесьте VLAN 100.', ['encapsulation dot1q 100 exact'], function (s) { return s.encaps['ge1/vl100'] === 'encapsulation dot1q 100 exact'; }),
        step('Снимите тег: rewrite pop 1.', ['rewrite pop 1'], function (s) { return !!s.rewrites['ge1/vl100']; }),
        step('Подключите vl100.', ['connect ip interface vl100'], function (s) { return linked(s, 'ge1/vl100', 'vl100'); }),
        step('Создайте service-instance ge1/vl200.', ['Сначала exit.', 'exit', 'service-instance ge1/vl200'], function (s) { return s.si === 'ge1/vl200' && s.mode === 'si'; }),
        step('Повесьте VLAN 200.', ['encapsulation dot1q 200 exact'], function (s) { return s.encaps['ge1/vl200'] === 'encapsulation dot1q 200 exact'; }),
        step('Снимите тег на vl200.', ['rewrite pop 1'], function (s) { return !!s.rewrites['ge1/vl200']; }),
        step('Подключите vl200.', ['connect ip interface vl200'], function (s) { return linked(s, 'ge1/vl200', 'vl200'); }),
        step('Создайте service-instance ge1/vl999.', ['Сначала exit.', 'exit', 'service-instance ge1/vl999'], function (s) { return s.si === 'ge1/vl999' && s.mode === 'si'; }),
        step('Повесьте VLAN 999.', ['encapsulation dot1q 999 exact'], function (s) { return s.encaps['ge1/vl999'] === 'encapsulation dot1q 999 exact'; }),
        step('Снимите тег на vl999.', ['rewrite pop 1'], function (s) { return !!s.rewrites['ge1/vl999']; }),
        step('Подключите vl999.', ['connect ip interface vl999'], function (s) { return linked(s, 'ge1/vl999', 'vl999'); }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && linked(s, 'ge1/vl999', 'vl999'); }),
        step('Проверьте: show ip interface brief.', ['show ip interface brief'], function (s, cmd) { return cmd === 'show ip interface brief' && linked(s, 'ge0/isp', 'isp'); }),
        step('Проверьте: show service-instance brief.', ['show service-instance brief'], function (s, cmd) { return cmd === 'show service-instance brief'; })
      ]
    },
    {
      id: 'hq-route', host: 'hq-rtr', ready: false,
      title: 'Маршрут HQ-RTR', skill: 'Интернет',
      goal: 'Шлюз к ISP — 172.16.1.1. После маршрута сохраните конфигурацию и проверьте ping 172.16.2.2.',
      recap: ['ip route 0.0.0.0/0 172.16.1.1', 'write memory сохраняет маршрут.', 'ping 172.16.2.2 проверяет путь до филиала.'],
      steps: [
        step('Добавьте маршрут через 172.16.1.1.', ['ip route 0.0.0.0/0 172.16.1.1'], function (s) { return s.route === '172.16.1.1'; }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.route === '172.16.1.1'; }),
        step('Проверьте ping 172.16.2.2.', ['ping 172.16.2.2'], function (s, cmd) { return cmd === 'ping 172.16.2.2' && s.route === '172.16.1.1' && linked(s, 'ge0/isp', 'isp'); })
      ]
    },
    {
      id: 'hq-user', host: 'hq-rtr', ready: false,
      title: 'Учётка HQ-RTR', skill: 'net_admin',
      goal: 'Создайте net_admin с паролем P@ssw0rd и ролью admin. После exit сохраните конфигурацию.',
      recap: ['username открывает режим учётки.', 'password и role admin задают внутри.', 'write memory сохраняет учётку.'],
      steps: [
        step('Создайте username net_admin.', ['username net_admin'], function (s) { return s.user === 'net_admin'; }),
        step('Задайте password P@ssw0rd.', ['password P@ssw0rd'], function (s) { return s.password === 'P@ssw0rd'; }),
        step('Назначьте role admin.', ['role admin'], function (s) { return s.role === 'admin'; }),
        step('Выйдите из режима учётки.', ['exit'], function (s) { return s.role === 'admin' && s.mode !== 'account'; }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.role === 'admin'; })
      ]
    },
    {
      id: 'hq-gre', host: 'hq-rtr', ready: false,
      title: 'GRE HQ-RTR', skill: 'Туннель',
      goal: 'tunnel.0 получает 10.10.10.1/30. Источник 172.16.1.2, назначение 172.16.2.2, mode gre. Затем write memory, show и ping 10.10.10.2.',
      recap: ['ip tunnel <свой isp> <чужой isp> mode gre', 'Проверка: ping 10.10.10.2'],
      steps: [
        step('Откройте interface tunnel.0.', ['interface tunnel.0'], function (s) { return s.mode === 'if' && s.iface === 'tunnel.0'; }),
        step('Задайте 10.10.10.1/30.', ['ip address 10.10.10.1/30'], function (s) { return s.tunnelAddr === '10.10.10.1/30'; }),
        step('Поднимите GRE до 172.16.2.2.', ['ip tunnel 172.16.1.2 172.16.2.2 mode gre'], function (s) { return s.tunnelSrc === '172.16.1.2' && s.tunnelDst === '172.16.2.2'; }),
        step('Выйдите из туннеля.', ['exit'], function (s) { return s.tunnelDst === '172.16.2.2' && s.mode !== 'if'; }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.tunnelDst === '172.16.2.2'; }),
        step('Посмотрите туннель: show interface tunnel.0.', ['show interface tunnel.0'], function (s, cmd) { return cmd === 'show interface tunnel.0' && !!s.tunnelDst; }),
        step('Проверьте ping 10.10.10.2.', ['ping 10.10.10.2'], function (s, cmd) { return cmd === 'ping 10.10.10.2' && s.tunnelDst === '172.16.2.2'; })
      ]
    },
    {
      id: 'hq-ospf', host: 'hq-rtr', ready: false,
      title: 'OSPF HQ-RTR', skill: 'Динамическая маршрутизация',
      goal: 'Hello оставляют только на tunnel.0. Сети туннеля и VLAN объявляют в area 0. MD5: ключ 1, пароль P@ssw0rd. Проверка — show ip ospf neighbor.',
      recap: ['passive-interface default, затем no passive-interface tunnel.0', 'MD5 ставят на tunnel.0', 'Сосед должен быть Full.'],
      steps: [
        step('Включите router ospf 1.', ['router ospf 1'], function (s) { return s.ospf && s.mode === 'ospf'; }),
        step('Запретите Hello везде.', ['passive-interface default'], function (s) { return s.ospfPassiveDefault; }),
        step('Разрешите Hello на tunnel.0.', ['no passive-interface tunnel.0'], function (s) { return s.ospfNoPassive.indexOf('tunnel.0') !== -1; }),
        step('Объявите 10.10.10.0/30.', ['network 10.10.10.0/30 area 0'], function (s) { return s.ospfNets.indexOf('10.10.10.0/30') !== -1; }),
        step('Объявите 10.10.100.0/27.', ['network 10.10.100.0/27 area 0'], function (s) { return s.ospfNets.indexOf('10.10.100.0/27') !== -1; }),
        step('Объявите 10.10.200.0/28.', ['network 10.10.200.0/28 area 0'], function (s) { return s.ospfNets.indexOf('10.10.200.0/28') !== -1; }),
        step('Объявите 10.10.30.0/29.', ['network 10.10.30.0/29 area 0'], function (s) { return s.ospfNets.indexOf('10.10.30.0/29') !== -1; }),
        step('Включите MD5 для area 0.', ['area 0 authentication message-digest'], function (s) { return s.ospfAuth; }),
        step('Откройте tunnel.0.', ['Сначала exit.', 'exit', 'interface tunnel.0'], function (s) { return s.mode === 'if' && s.iface === 'tunnel.0'; }),
        step('Включите MD5 на tunnel.0.', ['ip ospf authentication message-digest'], function (s) { return !!s.ospfIfAuth['tunnel.0']; }),
        step('Задайте ключ MD5.', ['ip ospf message-digest-key 1 md5 P@ssw0rd'], function (s) { return s.ospfKeys['tunnel.0'] === 'P@ssw0rd'; }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.ospfKeys['tunnel.0'] === 'P@ssw0rd'; }),
        step('Проверьте соседа: show ip ospf neighbor.', ['show ip ospf neighbor'], function (s, cmd) { return cmd === 'show ip ospf neighbor' && s.ospfKeys['tunnel.0'] === 'P@ssw0rd'; }),
        step('Проверьте туннель: show ip ospf interface tunnel.0.', ['show ip ospf interface tunnel.0'], function (s, cmd) { return cmd === 'show ip ospf interface tunnel.0'; })
      ]
    },
    {
      id: 'hq-nat', host: 'hq-rtr', ready: false,
      title: 'NAT HQ-RTR', skill: 'Динамический NAT',
      goal: 'isp — outside, VLAN 100/200/999 — inside. Пул HQ 10.10.30.1-10.10.200.14 и overload выпускают офис наружу.',
      recap: ['ip nat outside / ip nat inside', 'Пул HQ и правило overload', 'Проверка: show ip nat translations'],
      steps: [
        step('Откройте interface isp.', ['interface isp'], function (s) { return s.mode === 'if' && s.iface === 'isp'; }),
        step('Отметьте isp как outside.', ['ip nat outside'], function (s) { return s.natOutside.indexOf('isp') !== -1; }),
        step('Откройте vl100.', ['exit', 'interface vl100'], function (s) { return s.mode === 'if' && s.iface === 'vl100'; }),
        step('Отметьте vl100 как inside.', ['ip nat inside'], function (s) { return s.natInside.indexOf('vl100') !== -1; }),
        step('Откройте vl200.', ['exit', 'interface vl200'], function (s) { return s.mode === 'if' && s.iface === 'vl200'; }),
        step('Отметьте vl200 как inside.', ['ip nat inside'], function (s) { return s.natInside.indexOf('vl200') !== -1; }),
        step('Откройте vl999.', ['exit', 'interface vl999'], function (s) { return s.mode === 'if' && s.iface === 'vl999'; }),
        step('Отметьте vl999 как inside.', ['ip nat inside'], function (s) { return s.natInside.indexOf('vl999') !== -1; }),
        step('Создайте пул HQ.', ['Сначала exit.', 'exit', 'ip nat pool HQ 10.10.30.1-10.10.200.14'], function (s) { return s.natPool === 'HQ 10.10.30.1-10.10.200.14'; }),
        step('Включите overload.', ['ip nat source dynamic inside-to-outside pool HQ overload interface isp'], function (s) { return s.natRule; }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.natRule; }),
        step('Проверьте: show ip nat translations.', ['show ip nat translations'], function (s, cmd) { return cmd === 'show ip nat translations' && s.natRule; })
      ]
    },
    {
      id: 'hq-dhcp', host: 'hq-rtr', ready: false,
      title: 'DHCP HQ-RTR', skill: 'Пул VLAN200',
      goal: 'Клиентам VLAN 200 выдают адреса 10.10.200.2–14, шлюз .1, DNS 10.10.100.2 и домен au-team.irpo.',
      recap: ['ip pool VLAN200 10.10.200.2-10.10.200.14', 'domain-name au-team.irpo', 'dhcp-server 1 включают на vl200'],
      steps: [
        step('Создайте пул VLAN200.', ['ip pool VLAN200 10.10.200.2-10.10.200.14'], function (s) { return s.dhcpRange === '10.10.200.2-10.10.200.14'; }),
        step('Откройте dhcp-server 1.', ['dhcp-server 1'], function (s) { return s.mode === 'dhcp' || s.mode === 'pool'; }),
        step('Откройте pool VLAN200.', ['pool VLAN200'], function (s) { return s.mode === 'pool'; }),
        step('Задайте mask 28.', ['mask 28'], function (s) { return s.dhcpMask === '28'; }),
        step('Задайте gateway 10.10.200.1.', ['gateway 10.10.200.1'], function (s) { return s.dhcpGw === '10.10.200.1'; }),
        step('Задайте dns 10.10.100.2.', ['dns 10.10.100.2'], function (s) { return s.dhcpDns === '10.10.100.2'; }),
        step('Задайте domain-name au-team.irpo.', ['domain-name au-team.irpo'], function (s) { return s.dhcpDomain === 'au-team.irpo'; }),
        step('Включите DHCP на vl200.', ['Сначала end, configure terminal, interface vl200, dhcp-server 1.', 'end', 'configure terminal', 'interface vl200', 'dhcp-server 1'], function (s) { return s.dhcpOn === 'vl200'; }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.dhcpOn === 'vl200' && s.dhcpDomain === 'au-team.irpo'; }),
        step('Проверьте: show running-config dhcp-server 1.', ['show running-config dhcp-server 1'], function (s, cmd) { return cmd === 'show running-config dhcp-server 1' && s.dhcpDomain === 'au-team.irpo'; })
      ]
    },
    {
      id: 'hq-time', host: 'hq-rtr', ready: false,
      title: 'Время HQ-RTR', skill: 'Часовой пояс',
      goal: 'На EcoRouter пояс ставят командой ntp timezone utc+3.',
      recap: ['ntp timezone utc+3', 'После пояса сохраняют конфигурацию.'],
      steps: [
        step('Поставьте ntp timezone utc+3.', ['ntp timezone utc+3'], function (s) { return s.tz === 'utc+3'; }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.tz === 'utc+3'; })
      ]
    },
    {
      id: 'br-start', host: 'br-rtr', ready: false,
      title: 'Вход BR-RTR', skill: 'Имя филиала',
      goal: 'На филиале снова enable и configure terminal. Имя br-rtr, домен au-team.irpo, DNS 10.10.100.2.',
      recap: ['hostname br-rtr', 'ip domain-name au-team.irpo', 'ip name-server 10.10.100.2'],
      steps: [
        step('Войдите: enable.', ['enable'], function (s, cmd) { return cmd === 'enable' && s.mode !== 'user'; }),
        step('Откройте настройку.', ['configure terminal'], function (s) { return s.mode !== 'user' && s.mode !== 'priv'; }),
        step('Задайте имя br-rtr.', ['hostname br-rtr'], function (s) { return s.hostname === 'br-rtr'; }),
        step('Задайте домен au-team.irpo.', ['ip domain-name au-team.irpo'], function (s) { return s.domain === 'au-team.irpo'; }),
        step('Укажите DNS 10.10.100.2.', ['ip name-server 10.10.100.2'], function (s) { return s.nameserver === '10.10.100.2'; }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.domain === 'au-team.irpo'; })
      ]
    },
    {
      id: 'br-base', host: 'br-rtr', ready: false,
      title: 'Сеть BR-RTR', skill: 'Адреса и порты',
      goal: 'isp 172.16.2.2/28 и fw 10.20.10.1/30. Оба порта без VLAN-тега. Маршрут через 172.16.2.1, проверка ping 172.16.1.2.',
      recap: ['Два адреса: isp и fw.', 'ge0 и ge1 — encapsulation untagged.', 'Шлюз филиала: 172.16.2.1'],
      steps: [
        step('Откройте interface isp.', ['interface isp'], function (s) { return s.mode === 'if' && s.iface === 'isp'; }),
        step('Назначьте 172.16.2.2/28.', ['ip address 172.16.2.2/28'], function (s) { return hasAddr(s, 'isp', '172.16.2.2/28'); }),
        step('Откройте interface fw.', ['exit', 'interface fw'], function (s) { return s.mode === 'if' && s.iface === 'fw'; }),
        step('Назначьте 10.20.10.1/30.', ['ip address 10.20.10.1/30'], function (s) { return hasAddr(s, 'fw', '10.20.10.1/30'); }),
        step('Откройте port ge0.', ['exit', 'port ge0'], function (s) { return s.port === 'ge0'; }),
        step('Создайте ge0/isp и подключите isp.', ['service-instance ge0/isp', 'encapsulation untagged', 'connect ip interface isp'], function (s) { return linked(s, 'ge0/isp', 'isp') && s.encaps['ge0/isp'] === 'encapsulation untagged'; }),
        step('Откройте port ge1.', ['exit', 'port ge1'], function (s) { return s.port === 'ge1'; }),
        step('Создайте ge1/fw и подключите fw.', ['service-instance ge1/fw', 'encapsulation untagged', 'connect ip interface fw'], function (s) { return linked(s, 'ge1/fw', 'fw') && s.encaps['ge1/fw'] === 'encapsulation untagged'; }),
        step('Добавьте маршрут через 172.16.2.1.', ['Сначала end и configure terminal.', 'end', 'configure terminal', 'ip route 0.0.0.0/0 172.16.2.1'], function (s) { return s.route === '172.16.2.1'; }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.route === '172.16.2.1'; }),
        step('Проверьте ping 172.16.1.2.', ['ping 172.16.1.2'], function (s, cmd) { return cmd === 'ping 172.16.1.2' && s.route === '172.16.2.1'; })
      ]
    },
    {
      id: 'br-user', host: 'br-rtr', ready: false,
      title: 'Учётка BR-RTR', skill: 'net_admin',
      goal: 'На филиале та же учётка: net_admin, P@ssw0rd, роль admin.',
      recap: ['username net_admin', 'password P@ssw0rd', 'role admin и write memory'],
      steps: [
        step('Создайте username net_admin.', ['username net_admin'], function (s) { return s.user === 'net_admin'; }),
        step('Задайте пароль.', ['password P@ssw0rd'], function (s) { return s.password === 'P@ssw0rd'; }),
        step('Назначьте role admin.', ['role admin'], function (s) { return s.role === 'admin'; }),
        step('Выйдите из учётки.', ['exit'], function (s) { return s.role === 'admin' && s.mode !== 'account'; }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.role === 'admin'; })
      ]
    },
    {
      id: 'br-gre', host: 'br-rtr', ready: false,
      title: 'GRE BR-RTR', skill: 'Второй конец туннеля',
      goal: 'На филиале tunnel.0 получает 10.10.10.2/30, источник 172.16.2.2, назначение 172.16.1.2. Проверка — ping 10.10.10.1.',
      recap: ['Второй конец зеркалит HQ.', 'ping 10.10.10.1 проверяет туннель.'],
      steps: [
        step('Откройте interface tunnel.0.', ['interface tunnel.0'], function (s) { return s.mode === 'if' && s.iface === 'tunnel.0'; }),
        step('Задайте 10.10.10.2/30.', ['ip address 10.10.10.2/30'], function (s) { return s.tunnelAddr === '10.10.10.2/30'; }),
        step('Поднимите GRE до HQ-RTR.', ['ip tunnel 172.16.2.2 172.16.1.2 mode gre'], function (s) { return s.tunnelDst === '172.16.1.2'; }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.tunnelDst === '172.16.1.2'; }),
        step('Проверьте ping 10.10.10.1.', ['ping 10.10.10.1'], function (s, cmd) { return cmd === 'ping 10.10.10.1' && s.tunnelDst === '172.16.1.2'; })
      ]
    },
    {
      id: 'br-ospf', host: 'br-rtr', ready: false,
      title: 'OSPF BR-RTR', skill: 'Соседи филиала',
      goal: 'Hello нужны на tunnel.0 и fw. MD5 ставят на оба интерфейса. Соседей два: HQ-RTR и Ideco.',
      recap: ['no passive-interface tunnel.0 и fw', 'Сети 10.10.10.0/30 и 10.20.10.0/30', 'show ip ospf neighbor'],
      steps: [
        step('Включите router ospf 1.', ['router ospf 1'], function (s) { return s.ospf && s.mode === 'ospf'; }),
        step('Запретите Hello везде.', ['passive-interface default'], function (s) { return s.ospfPassiveDefault; }),
        step('Разрешите Hello на tunnel.0.', ['no passive-interface tunnel.0'], function (s) { return s.ospfNoPassive.indexOf('tunnel.0') !== -1; }),
        step('Разрешите Hello на fw.', ['no passive-interface fw'], function (s) { return s.ospfNoPassive.indexOf('fw') !== -1; }),
        step('Объявите сеть туннеля.', ['network 10.10.10.0/30 area 0'], function (s) { return s.ospfNets.indexOf('10.10.10.0/30') !== -1; }),
        step('Объявите сеть fw.', ['network 10.20.10.0/30 area 0'], function (s) { return s.ospfNets.indexOf('10.20.10.0/30') !== -1; }),
        step('Включите MD5 для area 0.', ['area 0 authentication message-digest'], function (s) { return s.ospfAuth; }),
        step('Откройте tunnel.0 и включите MD5.', ['exit', 'interface tunnel.0', 'ip ospf authentication message-digest', 'ip ospf message-digest-key 1 md5 P@ssw0rd'], function (s) { return s.ospfKeys['tunnel.0'] === 'P@ssw0rd'; }),
        step('Откройте fw и включите MD5.', ['exit', 'interface fw', 'ip ospf authentication message-digest', 'ip ospf message-digest-key 1 md5 P@ssw0rd'], function (s) { return s.ospfKeys.fw === 'P@ssw0rd'; }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.ospfKeys.fw === 'P@ssw0rd'; }),
        step('Проверьте: show ip ospf neighbor.', ['show ip ospf neighbor'], function (s, cmd) { return cmd === 'show ip ospf neighbor' && s.ospfKeys.fw === 'P@ssw0rd'; })
      ]
    },
    {
      id: 'br-nat', host: 'br-rtr', ready: false,
      title: 'NAT BR-RTR', skill: 'NAT филиала',
      goal: 'isp — outside, fw — inside. Пул BR 10.20.10.1-10.20.30.6 должен включать адрес Ideco.',
      recap: ['ip nat pool BR 10.20.10.1-10.20.30.6', 'overload через interface isp', 'show ip nat translations'],
      steps: [
        step('Откройте isp и отметьте outside.', ['interface isp', 'ip nat outside'], function (s) { return s.natOutside.indexOf('isp') !== -1; }),
        step('Откройте fw и отметьте inside.', ['exit', 'interface fw', 'ip nat inside'], function (s) { return s.natInside.indexOf('fw') !== -1; }),
        step('Создайте пул BR.', ['exit', 'ip nat pool BR 10.20.10.1-10.20.30.6'], function (s) { return s.natPool === 'BR 10.20.10.1-10.20.30.6'; }),
        step('Включите overload.', ['ip nat source dynamic inside-to-outside pool BR overload interface isp'], function (s) { return s.natRule; }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.natRule; }),
        step('Проверьте: show ip nat translations.', ['show ip nat translations'], function (s, cmd) { return cmd === 'show ip nat translations' && s.natRule; })
      ]
    },
    {
      id: 'br-time', host: 'br-rtr', ready: false,
      title: 'Время BR-RTR', skill: 'Часовой пояс',
      goal: 'На филиале тот же пояс: ntp timezone utc+3.',
      recap: ['ntp timezone utc+3', 'write memory'],
      steps: [
        step('Поставьте utc+3.', ['ntp timezone utc+3'], function (s) { return s.tz === 'utc+3'; }),
        step('Сохраните конфигурацию.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.tz === 'utc+3'; })
      ]
    },
    {
      id: 'hq-sec', host: 'hq-rtr', ready: true,
      title: 'SSH для Ansible HQ', skill: 'security none',
      goal: 'Чтобы Ansible ходил на роутер, в настройке разрешают security none и сохраняют конфигурацию.',
      recap: ['security none', 'write memory'],
      steps: [
        step('Войдите и откройте настройку.', ['enable', 'configure terminal'], function (s) { return s.mode === 'config' || s.mode === 'if' || s.mode === 'priv' && false || (s.mode !== 'user' && s.securityNone) || s.mode === 'config'; }),
        step('Разрешите security none.', ['security none'], function (s) { return s.securityNone; }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.securityNone; })
      ]
    },
    {
      id: 'br-sec', host: 'br-rtr', ready: true,
      title: 'SSH для Ansible BR', skill: 'security none',
      goal: 'На BR-RTR то же разрешение для Ansible: security none.',
      recap: ['security none', 'write memory'],
      steps: [
        step('Откройте настройку.', ['enable', 'configure terminal'], function (s) { return s.mode !== 'user'; }),
        step('Разрешите security none.', ['security none'], function (s) { return s.securityNone; }),
        step('Сохраните конфигурацию.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.securityNone; })
      ]
    },
    {
      id: 'br-ntp', host: 'br-rtr', ready: true,
      title: 'NTP BR-RTR', skill: 'Сервер времени',
      goal: 'BR-RTR берёт время у ISP: ntp server 172.16.2.1. Проверка — show ntp status.',
      recap: ['ntp server 172.16.2.1', 'show ntp status'],
      steps: [
        step('Откройте настройку.', ['enable', 'configure terminal'], function (s) { return s.mode !== 'user'; }),
        step('Укажите ntp server 172.16.2.1.', ['ntp server 172.16.2.1'], function (s) { return s.ntpServer === '172.16.2.1'; }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.ntpServer === '172.16.2.1'; }),
        step('Проверьте: show ntp status.', ['show ntp status'], function (s, cmd) { return cmd === 'show ntp status' && s.ntpServer === '172.16.2.1'; })
      ]
    },
    {
      id: 'hq-dnat', host: 'hq-rtr', ready: true,
      title: 'Проброс HQ-RTR', skill: 'Статический NAT',
      goal: 'Сайт HQ публикуют как 172.16.1.2:8080 → 10.10.100.2:80. SSH 2027 пробрасывают на тот же порт.',
      recap: ['ip nat source static tcp 10.10.100.2 80 172.16.1.2 8080', 'ip nat source static tcp 10.10.100.2 2027 172.16.1.2 2027'],
      steps: [
        step('Откройте настройку.', ['enable', 'configure terminal'], function (s) { return s.mode !== 'user'; }),
        step('Пробросьте сайт на 8080.', ['ip nat source static tcp 10.10.100.2 80 172.16.1.2 8080'], function (s) { return s.natStatic.indexOf('10.10.100.2 80 172.16.1.2 8080') !== -1; }),
        step('Пробросьте SSH 2027.', ['ip nat source static tcp 10.10.100.2 2027 172.16.1.2 2027'], function (s) { return s.natStatic.indexOf('10.10.100.2 2027 172.16.1.2 2027') !== -1; }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.natStatic.length >= 2; }),
        step('Проверьте: show ip nat translations.', ['show ip nat translations'], function (s, cmd) { return cmd === 'show ip nat translations' && s.natStatic.length >= 2; })
      ]
    },
    {
      id: 'br-dnat', host: 'br-rtr', ready: true,
      title: 'Проброс BR-RTR', skill: 'Статический NAT',
      goal: 'Docker филиала публикуют как 172.16.2.2:8080 → 10.20.20.2:8080. SSH 2027 тоже пробрасывают.',
      recap: ['ip nat source static tcp 10.20.20.2 8080 172.16.2.2 8080', 'ip nat source static tcp 10.20.20.2 2027 172.16.2.2 2027'],
      steps: [
        step('Откройте настройку.', ['enable', 'configure terminal'], function (s) { return s.mode !== 'user'; }),
        step('Пробросьте docker на 8080.', ['ip nat source static tcp 10.20.20.2 8080 172.16.2.2 8080'], function (s) { return s.natStatic.indexOf('10.20.20.2 8080 172.16.2.2 8080') !== -1; }),
        step('Пробросьте SSH 2027.', ['ip nat source static tcp 10.20.20.2 2027 172.16.2.2 2027'], function (s) { return s.natStatic.indexOf('10.20.20.2 2027 172.16.2.2 2027') !== -1; }),
        step('Сохраните и проверьте translations.', ['write memory', 'show ip nat translations'], function (s, cmd) { return (cmd === 'write memory' || cmd === 'show ip nat translations') && s.natStatic.length >= 2 && (cmd === 'show ip nat translations' || s.saved); })
      ]
    },
    {
      id: 'hq-ipsec', host: 'hq-rtr', ready: true,
      title: 'IPsec HQ-RTR', skill: 'Защищённый туннель',
      goal: 'GRE прячут в IPsec. Профиль IPSEC, карта CMAP, фильтр FMAP и MTU 1360 на tunnel.0. Ключ P@ssw0rd.',
      recap: ['crypto-ipsec ike enable', 'profile IPSEC ike-v2 и pre-shared-key', 'filter-map вешают на tunnel.0'],
      steps: [
        step('Откройте настройку.', ['enable', 'configure terminal'], function (s) { return s.mode !== 'user'; }),
        step('Включите crypto-ipsec ike enable.', ['crypto-ipsec ike enable'], function (s) { return s.ikeOn; }),
        step('Создайте профиль IPSEC ike-v2.', ['crypto-ipsec profile IPSEC ike-v2'], function (s) { return s.ipsecProfile; }),
        step('Задайте mode tunnel и ключ.', ['mode tunnel', 'nat-traversal', 'ike-phase1', 'proposal aes256-sha256-modp2048', 'auth pre-shared-key P@ssw0rd'], function (s) { return s.ipsecKey === 'P@ssw0rd'; }),
        step('Соберите crypto-map CMAP.', ['exit', 'crypto-map CMAP 10', 'match peer 172.16.2.2', 'set crypto-ipsec profile IPSEC'], function (s) { return s.cryptoMap; }),
        step('Соберите filter-map FMAP для GRE и UDP 4500.', ['filter-map ipv4 FMAP 10', 'match gre host 172.16.1.2 host 172.16.2.2', 'set crypto-map CMAP peer 172.16.2.2', 'filter-map ipv4 FMAP 20', 'match udp host 172.16.2.2 eq 4500 host 172.16.1.2 eq 4500', 'set crypto-map CMAP peer 172.16.2.2', 'filter-map ipv4 FMAP 30', 'match any any any', 'set accept'], function (s) { return !!s.fmap[10] && !!s.fmap[20] && !!s.fmap[30]; }),
        step('Повесьте фильтр на tunnel.0 и MTU 1360.', ['interface tunnel.0', 'ip mtu 1360', 'set filter-map in FMAP 10'], function (s) { return s.tunnelMtu === '1360' && s.tunnelFilter === 'FMAP 10'; }),
        step('Сохраните и проверьте ping 10.10.10.2.', ['write memory', 'ping 10.10.10.2'], function (s, cmd) { return cmd === 'ping 10.10.10.2' && s.tunnelFilter === 'FMAP 10'; }),
        step('Посмотрите SA: show crypto-ipsec ike security-associations.', ['show crypto-ipsec ike security-associations'], function (s, cmd) { return cmd === 'show crypto-ipsec ike security-associations' && s.ikeOn; })
      ]
    },
    {
      id: 'br-ipsec', host: 'br-rtr', ready: true,
      title: 'IPsec BR-RTR', skill: 'Второй конец IPsec',
      goal: 'На филиале тот же профиль и фильтр. Пир — HQ-RTR. После настройки туннель снова отвечает на ping.',
      recap: ['Те же crypto-ipsec и FMAP', 'Пир 172.16.1.2', 'ping 10.10.10.1'],
      steps: [
        step('Откройте настройку и включите IKE.', ['enable', 'configure terminal', 'crypto-ipsec ike enable'], function (s) { return s.ikeOn; }),
        step('Создайте профиль и ключ P@ssw0rd.', ['crypto-ipsec profile IPSEC ike-v2', 'mode tunnel', 'auth pre-shared-key P@ssw0rd'], function (s) { return s.ipsecProfile && s.ipsecKey === 'P@ssw0rd'; }),
        step('Соберите CMAP и FMAP.', ['crypto-map CMAP 10', 'match peer 172.16.1.2', 'set crypto-ipsec profile IPSEC', 'filter-map ipv4 FMAP 10', 'match gre host 172.16.2.2 host 172.16.1.2', 'set crypto-map CMAP peer 172.16.1.2', 'filter-map ipv4 FMAP 20', 'match udp host 172.16.1.2 eq 4500 host 172.16.2.2 eq 4500', 'set crypto-map CMAP peer 172.16.1.2', 'filter-map ipv4 FMAP 30', 'match any any any', 'set accept'], function (s) { return s.cryptoMap && !!s.fmap[10] && !!s.fmap[30]; }),
        step('Повесьте фильтр на tunnel.0.', ['interface tunnel.0', 'ip mtu 1360', 'set filter-map in FMAP 10'], function (s) { return s.tunnelFilter === 'FMAP 10'; }),
        step('Проверьте ping 10.10.10.1.', ['ping 10.10.10.1'], function (s, cmd) { return cmd === 'ping 10.10.10.1' && s.tunnelFilter === 'FMAP 10'; })
      ]
    },
    {
      id: 'hq-fw', host: 'hq-rtr', ready: true,
      title: 'Экран HQ-RTR', skill: 'Filter-map',
      goal: 'Правило «разрешить всё» снимают. Вместо него открывают нужные службы: DNS, HTTP, HTTPS, NTP, ICMP и SSH.',
      recap: ['no filter-map ipv4 FMAP 30', 'FMAP 21 — доменные службы', 'FMAP 22 — http, https, ntp, icmp, ospf'],
      steps: [
        step('Откройте настройку.', ['enable', 'configure terminal'], function (s) { return s.mode !== 'user'; }),
        step('Удалите filter-map FMAP 30.', ['no filter-map ipv4 FMAP 30'], function (s) { return !s.fmap[30]; }),
        step('Добавьте FMAP 21 для доменных служб.', ['filter-map ipv4 FMAP 21', 'match tcp any any eq dns', 'set accept'], function (s) { return !!s.fmap[21]; }),
        step('Добавьте FMAP 22 для http, https, ntp и icmp.', ['filter-map ipv4 FMAP 22', 'match icmp any any', 'match tcp any any eq http', 'match tcp any any eq https', 'set accept'], function (s) { return !!s.fmap[22]; }),
        step('Сохраните: write memory.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && !s.fmap[30] && !!s.fmap[22]; })
      ]
    },
    {
      id: 'br-fw', host: 'br-rtr', ready: true,
      title: 'Экран BR-RTR', skill: 'Filter-map',
      goal: 'На филиале тот же экран: снять FMAP 30 и открыть нужные службы.',
      recap: ['no filter-map ipv4 FMAP 30', 'FMAP 21 и FMAP 22'],
      steps: [
        step('Откройте настройку.', ['enable', 'configure terminal'], function (s) { return s.mode !== 'user'; }),
        step('Удалите FMAP 30.', ['no filter-map ipv4 FMAP 30'], function (s) { return !s.fmap[30]; }),
        step('Добавьте FMAP 21.', ['filter-map ipv4 FMAP 21', 'set accept'], function (s) { return !!s.fmap[21]; }),
        step('Добавьте FMAP 22.', ['filter-map ipv4 FMAP 22', 'set accept'], function (s) { return !!s.fmap[22]; }),
        step('Сохраните конфигурацию.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && !!s.fmap[22]; })
      ]
    },
    {
      id: 'hq-log', host: 'hq-rtr', ready: true,
      title: 'Логи HQ-RTR', skill: 'rsyslog',
      goal: 'Роутер отправляет журналы на HQ-SRV. На стенде сервер логов — 10.10.100.2.',
      recap: ['rsyslog host 10.10.100.2', 'write memory'],
      steps: [
        step('Откройте настройку.', ['enable', 'configure terminal'], function (s) { return s.mode !== 'user'; }),
        step('Укажите rsyslog host 10.10.100.2.', ['rsyslog host 10.10.100.2'], function (s) { return s.rsyslog === '10.10.100.2'; }),
        step('Сохраните конфигурацию.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.rsyslog === '10.10.100.2'; })
      ]
    },
    {
      id: 'br-log', host: 'br-rtr', ready: true,
      title: 'Логи BR-RTR', skill: 'rsyslog',
      goal: 'Филиал тоже шлёт warning и выше на HQ-SRV 10.10.100.2.',
      recap: ['rsyslog host 10.10.100.2', 'write memory'],
      steps: [
        step('Откройте настройку.', ['enable', 'configure terminal'], function (s) { return s.mode !== 'user'; }),
        step('Укажите сервер логов.', ['rsyslog host 10.10.100.2'], function (s) { return s.rsyslog === '10.10.100.2'; }),
        step('Сохраните конфигурацию.', ['write memory'], function (s, cmd) { return cmd === 'write memory' && s.rsyslog === '10.10.100.2'; })
      ]
    }
  ];

  const icons = {};
  tasks.forEach(function (task, i) {
    icons[task.id] = String(i + 1);
  });

  function normalize(cmd) {
    return String(cmd || '').replace(/\s+/g, ' ').trim();
  }

  function promptText() {
    const s = box();
    const host = s.hostname;
    if (s.mode === 'user') return host + '>';
    if (s.mode === 'priv') return host + '#';
    if (s.mode === 'config') return host + '(config)#';
    if (s.mode === 'if') return host + '(config-if)#';
    if (s.mode === 'port') return host + '(config-port)#';
    if (s.mode === 'si') return host + '(config-service-instance)#';
    if (s.mode === 'ospf') return host + '(config-ospf)#';
    if (s.mode === 'account') return host + '(config-user)#';
    if (s.mode === 'dhcp') return host + '(config-dhcp-server)#';
    if (s.mode === 'pool') return host + '(config-dhcp-pool)#';
    if (s.mode === 'crypto') return host + '(config-crypto)#';
    if (s.mode === 'cmap') return host + '(config-crypto-map)#';
    if (s.mode === 'fmap') return host + '(config-filter)#';
    return host + '#';
  }

  function needConfig(s) {
    return s.mode !== 'user' && s.mode !== 'priv';
  }

  function runOne(s, cmd) {
    if (!cmd) return '';
    if (cmd === 'help') {
      return 'enable, configure terminal, hostname, ip domain-name, interface, port, ip route, ping, username, tunnel.0, router ospf, ip nat, dhcp-server, ntp, security none, crypto-ipsec, filter-map, rsyslog, write memory, show, exit, end';
    }
    if (cmd === 'enable') {
      if (s.mode === 'user') s.mode = 'priv';
      return '';
    }
    if (cmd === 'configure terminal' || cmd === 'conf t') {
      if (s.mode === 'priv' || needConfig(s)) s.mode = 'config';
      else return 'Сначала enable.';
      return '';
    }
    if (cmd === 'end') {
      s.mode = s.mode === 'user' ? 'user' : 'priv';
      s.iface = '';
      return '';
    }
    if (cmd === 'exit') {
      if (s.mode === 'si') s.mode = 'port';
      else if (s.mode === 'pool') s.mode = 'dhcp';
      else if (s.mode === 'if' || s.mode === 'port' || s.mode === 'ospf' || s.mode === 'account' || s.mode === 'dhcp' || s.mode === 'crypto' || s.mode === 'cmap' || s.mode === 'fmap') s.mode = 'config';
      else if (s.mode === 'config') s.mode = 'priv';
      else if (s.mode === 'priv') s.mode = 'user';
      if (s.mode !== 'if') s.iface = '';
      return '';
    }
    if (cmd.indexOf('hostname ') === 0 && needConfig(s)) { s.hostname = cmd.slice(9); s.mode = 'config'; return ''; }
    if (cmd.indexOf('ip domain-name ') === 0 && needConfig(s)) { s.domain = cmd.slice(15); return ''; }
    if (cmd.indexOf('ip name-server ') === 0 && needConfig(s)) { s.nameserver = cmd.slice(15); return ''; }
    if (cmd.indexOf('interface ') === 0 && needConfig(s)) { s.iface = cmd.slice(10); s.mode = 'if'; return ''; }
    if (cmd.indexOf('ip address ') === 0 && s.mode === 'if') {
      const addr = cmd.slice(11);
      if (s.iface === 'tunnel.0') s.tunnelAddr = addr;
      else s.ifaces[s.iface] = addr;
      return '';
    }
    if (cmd.indexOf('ip tunnel ') === 0 && s.mode === 'if') {
      const m = cmd.match(/^ip tunnel (\S+) (\S+) mode gre$/);
      if (!m) return 'Нужно: ip tunnel <source> <destination> mode gre';
      s.tunnelSrc = m[1];
      s.tunnelDst = m[2];
      return '';
    }
    if (cmd.indexOf('ip mtu ') === 0 && s.mode === 'if') { s.tunnelMtu = cmd.slice(7); return ''; }
    if (cmd.indexOf('set filter-map in ') === 0 && s.mode === 'if') { s.tunnelFilter = cmd.slice(18); return ''; }
    if (cmd.indexOf('port ') === 0 && needConfig(s)) { s.port = cmd.slice(5); s.mode = 'port'; return ''; }
    if (cmd.indexOf('service-instance ') === 0 && (s.mode === 'port' || s.mode === 'si')) { s.si = cmd.slice(17); s.mode = 'si'; return ''; }
    if ((cmd === 'encapsulation untagged' || cmd.indexOf('encapsulation dot1q ') === 0) && s.mode === 'si') { s.encaps[s.si] = cmd; return ''; }
    if (cmd === 'rewrite pop 1' && s.mode === 'si') { s.rewrites[s.si] = true; return ''; }
    if (cmd.indexOf('connect ip interface ') === 0 && s.mode === 'si') { s.links[s.si] = cmd.slice(21); return ''; }
    if (cmd.indexOf('ip route 0.0.0.0/0 ') === 0 && needConfig(s)) { s.route = cmd.slice(19); s.mode = 'config'; return ''; }
    if (cmd.indexOf('username ') === 0 && needConfig(s)) { s.user = cmd.slice(9); s.mode = 'account'; return ''; }
    if (cmd.indexOf('password ') === 0 && s.mode === 'account') { s.password = cmd.slice(9); return ''; }
    if (cmd.indexOf('role ') === 0 && s.mode === 'account') { s.role = cmd.slice(5); return ''; }
    if (cmd === 'router ospf 1' && needConfig(s)) { s.ospf = true; s.mode = 'ospf'; return ''; }
    if (cmd === 'passive-interface default' && s.mode === 'ospf') { s.ospfPassiveDefault = true; return ''; }
    if (cmd.indexOf('no passive-interface ') === 0 && s.mode === 'ospf') {
      const name = cmd.slice(21);
      if (s.ospfNoPassive.indexOf(name) === -1) s.ospfNoPassive.push(name);
      return '';
    }
    if (cmd.indexOf('network ') === 0 && s.mode === 'ospf') {
      const net = cmd.slice(8).replace(/ area 0$/, '');
      if (s.ospfNets.indexOf(net) === -1) s.ospfNets.push(net);
      return '';
    }
    if (cmd === 'area 0 authentication message-digest' && s.mode === 'ospf') { s.ospfAuth = true; return ''; }
    if (cmd === 'ip ospf authentication message-digest' && s.mode === 'if') { s.ospfIfAuth[s.iface] = true; return ''; }
    if (cmd.indexOf('ip ospf message-digest-key 1 md5 ') === 0 && s.mode === 'if') { s.ospfKeys[s.iface] = cmd.slice(33); return ''; }
    if (cmd === 'ip nat outside' && s.mode === 'if') {
      if (s.natOutside.indexOf(s.iface) === -1) s.natOutside.push(s.iface);
      return '';
    }
    if (cmd === 'ip nat inside' && s.mode === 'if') {
      if (s.natInside.indexOf(s.iface) === -1) s.natInside.push(s.iface);
      return '';
    }
    if (cmd.indexOf('ip nat pool ') === 0 && needConfig(s)) { s.natPool = cmd.slice(12); s.mode = 'config'; return ''; }
    if (cmd.indexOf('ip nat source dynamic inside-to-outside pool ') === 0 && needConfig(s)) { s.natRule = true; return ''; }
    if (cmd.indexOf('ip nat source static tcp ') === 0 && needConfig(s)) {
      const rule = cmd.slice(25);
      if (s.natStatic.indexOf(rule) === -1) s.natStatic.push(rule);
      return '';
    }
    if (cmd.indexOf('ip pool ') === 0 && needConfig(s)) {
      const parts = cmd.split(' ');
      s.dhcpPool = parts[2];
      s.dhcpRange = parts[3] || '';
      s.mode = 'config';
      return '';
    }
    if (cmd === 'dhcp-server 1' && s.mode === 'if') { s.dhcpOn = s.iface; return ''; }
    if (cmd === 'dhcp-server 1' && needConfig(s)) { s.mode = 'dhcp'; return ''; }
    if (cmd.indexOf('pool ') === 0 && s.mode === 'dhcp') { s.mode = 'pool'; return ''; }
    if (cmd.indexOf('mask ') === 0 && s.mode === 'pool') { s.dhcpMask = cmd.slice(5); return ''; }
    if (cmd.indexOf('gateway ') === 0 && s.mode === 'pool') { s.dhcpGw = cmd.slice(8); return ''; }
    if (cmd.indexOf('dns ') === 0 && s.mode === 'pool') { s.dhcpDns = cmd.slice(4); return ''; }
    if (cmd.indexOf('domain-name ') === 0 && s.mode === 'pool') { s.dhcpDomain = cmd.slice(12); return ''; }
    if (cmd.indexOf('ntp timezone ') === 0 && needConfig(s)) { s.tz = cmd.slice(13); s.mode = 'config'; return ''; }
    if (cmd.indexOf('ntp server ') === 0 && needConfig(s)) { s.ntpServer = cmd.slice(11); return ''; }
    if (cmd === 'security none' && needConfig(s)) { s.securityNone = true; return ''; }
    if (cmd === 'crypto-ipsec ike enable' && needConfig(s)) { s.ikeOn = true; return ''; }
    if (cmd.indexOf('crypto-ipsec profile ') === 0 && needConfig(s)) { s.ipsecProfile = true; s.mode = 'crypto'; return ''; }
    if ((cmd === 'mode tunnel' || cmd === 'nat-traversal' || cmd === 'ike-phase1' || cmd === 'ike-phase2' || cmd.indexOf('proposal ') === 0 || cmd === 'protocol esp' || cmd.indexOf('local-ts ') === 0 || cmd.indexOf('remote-ts ') === 0) && (s.mode === 'crypto' || s.mode === 'config')) return '';
    if (cmd.indexOf('auth pre-shared-key ') === 0 && needConfig(s)) { s.ipsecKey = cmd.slice(20); return ''; }
    if (cmd.indexOf('crypto-map ') === 0 && needConfig(s)) { s.mode = 'cmap'; return ''; }
    if ((cmd.indexOf('match peer ') === 0 || cmd.indexOf('set crypto-ipsec profile ') === 0) && (s.mode === 'cmap' || s.mode === 'config')) {
      if (cmd.indexOf('set crypto-ipsec profile ') === 0) s.cryptoMap = true;
      return '';
    }
    if (cmd.indexOf('no filter-map ipv4 FMAP ') === 0 && needConfig(s)) {
      delete s.fmap[Number(cmd.slice(24))];
      return '';
    }
    if (cmd.indexOf('filter-map ipv4 FMAP ') === 0 && needConfig(s)) {
      const n = Number(cmd.slice(21).split(' ')[0]);
      s.fmap[n] = s.fmap[n] || { match: [], accept: false };
      s.mode = 'fmap';
      s._fmap = n;
      return '';
    }
    if (cmd.indexOf('match ') === 0 && (s.mode === 'fmap' || s.mode === 'cmap' || s.mode === 'config')) {
      if (s._fmap && s.fmap[s._fmap]) s.fmap[s._fmap].match.push(cmd);
      return '';
    }
    if ((cmd === 'set accept' || cmd.indexOf('set crypto-map ') === 0) && (s.mode === 'fmap' || s.mode === 'config')) {
      if (s._fmap && s.fmap[s._fmap]) s.fmap[s._fmap].accept = true;
      return '';
    }
    if (cmd.indexOf('rsyslog host ') === 0 && needConfig(s)) { s.rsyslog = cmd.slice(13); return ''; }
    if (cmd === 'write memory' || cmd === 'write') { s.saved = true; return 'Конфигурация сохранена.'; }
    if (cmd === 'show ip interface brief') {
      const names = Object.keys(s.ifaces);
      if (s.tunnelAddr) names.push('tunnel.0');
      return names.map(function (name) {
        const addr = name === 'tunnel.0' ? s.tunnelAddr : s.ifaces[name];
        const up = name === 'tunnel.0' ? !!s.tunnelDst : Object.keys(s.links).some(function (si) { return s.links[si] === name; });
        return name + '  ' + addr + (up ? '  up' : '  down');
      }).join('\n') || 'интерфейсов нет';
    }
    if (cmd === 'show service-instance brief') {
      return Object.keys(s.links).map(function (si) { return si + '  ' + s.links[si]; }).join('\n') || 'service-instance нет';
    }
    if (cmd === 'show interface tunnel.0') {
      return s.tunnelAddr ? 'tunnel.0  ' + s.tunnelAddr + (s.tunnelDst ? '  up\nip tunnel ' + s.tunnelSrc + ' ' + s.tunnelDst + ' mode gre' : '  down') : 'tunnel.0 нет';
    }
    if (cmd === 'show ip ospf neighbor') {
      if (!s.ospf || !s.ospfKeys['tunnel.0']) return 'соседей нет';
      if (s.id === 'br-rtr') return '10.10.10.1  Full  tunnel.0\n10.20.10.2  Full  fw';
      return '10.10.10.2  Full  tunnel.0';
    }
    if (cmd.indexOf('show ip ospf interface') === 0) return (s.iface || 'tunnel.0') + '  MD5  area 0';
    if (cmd === 'show ip route ospf' || cmd === 'show ip route') return s.route ? 'S*  0.0.0.0/0 via ' + s.route : 'маршрута нет';
    if (cmd === 'show ip nat translations') {
      const lines = [];
      if (s.natRule) lines.push(s.id === 'hq-rtr' ? '10.10.100.2 -> 172.16.1.2' : '10.20.20.2 -> 172.16.2.2');
      s.natStatic.forEach(function (rule) { lines.push('static tcp ' + rule); });
      return lines.join('\n') || 'таблица пуста';
    }
    if (cmd === 'show running-config dhcp-server 1') {
      return 'dhcp-server 1\npool ' + (s.dhcpPool || '') + '\nmask ' + s.dhcpMask + '\ngateway ' + s.dhcpGw + '\ndns ' + s.dhcpDns + '\ndomain-name ' + s.dhcpDomain;
    }
    if (cmd.indexOf('show dhcp-server clients') === 0) return '10.10.200.8  hq-cli';
    if (cmd === 'show ntp status') return s.ntpServer ? 'synchronized to ' + s.ntpServer : (s.tz ? 'timezone ' + s.tz : 'ntp не настроен');
    if (cmd === 'show crypto-ipsec ike security-associations') return s.ikeOn && s.ipsecKey ? 'peer ESTABLISHED' : 'SA нет';
    if (cmd === 'show running-config' || cmd === 'show run') {
      return 'hostname ' + s.hostname + (s.domain ? '\nip domain-name ' + s.domain : '');
    }
    if (cmd.indexOf('ping ') === 0) {
      const target = cmd.slice(5);
      if (!s.route) return 'ping: нет маршрута по умолчанию';
      return 'PING ' + target + ': 5 packets transmitted, 5 received';
    }
    if (cmd.indexOf('show ') === 0) return 'Доступны show ip interface brief, show ip ospf neighbor, show ip nat translations, show ntp status, show running-config.';
    if (!needConfig(s) && s.mode !== 'priv') return 'Сначала enable, затем configure terminal.';
    return cmd.split(' ')[0] + ': команда не поддерживается в тренажёре. help — список.';
  }

  function run(raw) {
    const s = box();
    const parts = String(raw || '').split(/\s*&&\s*/);
    if (parts.length === 1) return runOne(s, normalize(raw));
    return parts.map(function (part) { return runOne(s, normalize(part)); }).filter(Boolean).join('\n');
  }

  window.TrainerApp = {
    id: 'eco-v4',
    tasks: tasks,
    icons: icons,
    cheatSheet: [
      'enable && configure terminal',
      'hostname hq-rtr && ip domain-name au-team.irpo',
      'ip address 172.16.1.2/28',
      'ip tunnel 172.16.1.2 172.16.2.2 mode gre',
      'router ospf 1',
      'ip nat source dynamic inside-to-outside pool HQ overload interface isp',
      'domain-name au-team.irpo',
      'ntp timezone utc+3',
      'ip nat source static tcp 10.10.100.2 80 172.16.1.2 8080',
      'crypto-ipsec ike enable',
      'write memory'
    ],
    facts: function (task) {
      const s = devices[task.host];
      return [
        { label: 'Узел', value: task.host === 'hq-rtr' ? 'HQ-RTR' : 'BR-RTR' },
        { label: 'Имя', value: s.hostname, done: s.hostname === 'hq-rtr' || s.hostname === 'br-rtr' },
        { label: 'Домен', value: s.domain || 'не задан', done: s.domain === 'au-team.irpo' },
        { label: 'Режим', value: s.mode, done: s.mode !== 'user' }
      ];
    },
    place: function (task) { return task.host === 'hq-rtr' ? 'HQ-RTR' : 'BR-RTR'; },
    prompt: promptText,
    intro: function (task) {
      return 'Сейчас ' + (task.host === 'hq-rtr' ? 'HQ-RTR' : 'BR-RTR') + '. Смотрите приглашение: > обычный режим, # привилегированный, (config)# настройка. Tab дополняет, help показывает список.';
    },
    enter: function (task) {
      activeId = task.host;
      if (task.ready) {
        if (task.host === 'hq-rtr') seedHq(devices['hq-rtr']);
        else seedBr(devices['br-rtr']);
      }
    },
    run: run,
    complete: function (value) {
      const vocab = ['enable', 'configure terminal', 'hostname hq-rtr', 'hostname br-rtr', 'ip domain-name au-team.irpo', 'ip name-server 10.10.100.2', 'write memory', 'show ip ospf neighbor', 'show ip nat translations', 'ntp timezone utc+3', 'security none', 'crypto-ipsec ike enable'];
      const raw = String(value || '');
      const hits = vocab.filter(function (item) { return item.indexOf(raw) === 0 && item !== raw; });
      if (hits.length === 1) return hits[0];
      return null;
    },
    snapshot: function () { return JSON.parse(JSON.stringify({ devices: devices, activeId: activeId })); },
    restore: function (data) {
      if (!data || !data.devices) return;
      Object.keys(devices).forEach(function (key) {
        if (data.devices[key]) devices[key] = Object.assign(fresh(key), data.devices[key]);
      });
      if (data.activeId) activeId = data.activeId;
    },
    stepOk: function (taskIndex, stepIndex, raw) {
      activeId = tasks[taskIndex].host;
      const check = tasks[taskIndex].steps[stepIndex].check;
      const s = box();
      const cmd = normalize(raw);
      if (check(s, cmd)) return true;
      const parts = String(raw || '').split(/\s+/);
      return false;
    },
    reset: function (task) {
      devices[task.host] = fresh(task.host);
      if (task.ready) {
        if (task.host === 'hq-rtr') seedHq(devices[task.host]);
        else seedBr(devices[task.host]);
      }
    }
  };
})();
