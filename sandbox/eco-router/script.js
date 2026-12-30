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
      natOutside: [],
      natInside: [],
      natPool: '',
      natRule: false,
      dhcpPool: '',
      dhcpRange: '',
      dhcpMask: '',
      dhcpGw: '',
      dhcpDns: '',
      dhcpDomain: '',
      dhcpOn: '',
      tz: ''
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

  const tasks = [
    {
      id: 'hq-start',
      host: 'hq-rtr',
      title: 'Вход на HQ-RTR',
      skill: 'Задать имя',
      goal: 'Консоль EcoRouter начинается с приглашения HQ-RTR>. В этом режиме почти ничего настроить нельзя. Сначала войдите в привилегированный режим командой enable — приглашение станет #. Затем откройте настройку командой configure terminal — приглашение станет (config)#. После этого задайте имя hq-rtr, домен study.domer.org и DNS 10.10.100.2. Каждая из этих трёх настроек — отдельная команда.',
      recap: ['enable открывает режим #, configure terminal — режим настройки.', 'Имя, домен и DNS задают тремя отдельными командами.'],
      steps: [
        step('Войдите в привилегированный режим. Сейчас приглашение заканчивается на >. Команда enable сменит его на #. Без этого режима настройку открыть нельзя.', ['Этот режим открывает команда enable. Приглашение сменится с > на #.', 'enable'], function (s, cmd) { return cmd === 'enable' && (s.mode === 'priv' || s.mode === 'config'); }),
        step('Откройте режим настройки. Из режима # введите configure terminal. Приглашение станет (config)# — только здесь принимают hostname, адреса и остальные настройки.', ['Из привилегированного режима настройку открывает configure terminal.', 'configure terminal'], function (s) { return s.mode !== 'user' && s.mode !== 'priv'; }),
        step('Задайте имя hq-rtr. Команда hostname работает только в режиме настройки. После успеха приглашение станет hq-rtr(config)#.', ['Имя задают командой hostname в режиме настройки.', 'hostname hq-rtr'], function (s) { return s.hostname === 'hq-rtr'; }),
        step('Задайте домен study.domer.org. Это отдельная команда ip domain-name, её нельзя совмещать с hostname.', ['Домен задаёт ip domain-name.', 'ip domain-name study.domer.org'], function (s) { return s.domain === 'study.domer.org'; }),
        step('Укажите DNS 10.10.100.2. Это DNS головного офиса, его задаёт команда ip name-server.', ['DNS задаёт ip name-server.', 'ip name-server 10.10.100.2'], function (s) { return s.nameserver === '10.10.100.2'; })
      ]
    },
    {
      id: 'hq-addr',
      host: 'hq-rtr',
      title: 'Адреса HQ-RTR',
      skill: 'Задать IP',
      goal: 'На HQ-RTR четыре адреса. isp смотрит к провайдеру: 172.16.1.2/28. vl100 — сеть серверов: 10.10.100.1/27. vl200 — сеть клиентов: 10.10.200.1/28. vl999 — служебная сеть: 10.10.30.1/29. На каждый интерфейс одна и та же тройка: зайти командой interface, назначить адрес командой ip address, выйти командой exit. Пока вы внутри одного интерфейса, адрес другого назначить нельзя.',
      recap: ['Адрес назначают только внутри interface.', 'После ip address выходят командой exit.', 'Потом открывают следующий интерфейс и повторяют ту же тройку.'],
      steps: [
        step('Откройте интерфейс isp.', ['interface isp'], function (s) { return s.mode === 'if' && s.iface === 'isp'; }),
        step('Назначьте isp адрес 172.16.1.2/28.', ['ip address 172.16.1.2/28'], function (s) { return hasAddr(s, 'isp', '172.16.1.2/28'); }),
        step('Выйдите из интерфейса isp.', ['exit'], function (s) { return hasAddr(s, 'isp', '172.16.1.2/28') && s.mode !== 'if'; }),
        step('Откройте интерфейс vl100.', ['interface vl100'], function (s) { return s.mode === 'if' && s.iface === 'vl100'; }),
        step('Назначьте vl100 адрес 10.10.100.1/27.', ['ip address 10.10.100.1/27'], function (s) { return hasAddr(s, 'vl100', '10.10.100.1/27'); }),
        step('Выйдите из интерфейса vl100.', ['exit'], function (s) { return hasAddr(s, 'vl100', '10.10.100.1/27') && s.mode !== 'if'; }),
        step('Откройте интерфейс vl200.', ['interface vl200'], function (s) { return s.mode === 'if' && s.iface === 'vl200'; }),
        step('Назначьте vl200 адрес 10.10.200.1/28.', ['ip address 10.10.200.1/28'], function (s) { return hasAddr(s, 'vl200', '10.10.200.1/28'); }),
        step('Выйдите из интерфейса vl200.', ['exit'], function (s) { return hasAddr(s, 'vl200', '10.10.200.1/28') && s.mode !== 'if'; }),
        step('Откройте интерфейс vl999.', ['interface vl999'], function (s) { return s.mode === 'if' && s.iface === 'vl999'; }),
        step('Назначьте vl999 адрес 10.10.30.1/29.', ['ip address 10.10.30.1/29'], function (s) { return hasAddr(s, 'vl999', '10.10.30.1/29'); }),
        step('Выйдите из интерфейса vl999.', ['exit'], function (s) { return hasAddr(s, 'vl999', '10.10.30.1/29') && s.mode !== 'if'; })
      ]
    },
    {
      id: 'hq-ports',
      host: 'hq-rtr',
      title: 'Порты HQ-RTR',
      skill: 'Подключить порты',
      goal: 'Адрес на интерфейсе ещё не значит, что порт работает. Пока нет connect ip interface, интерфейс остаётся down. ge0 смотрит к ISP, кадры там без VLAN-тега. ge1 — транк в офис: на нём три VLAN — 100, 200 и 999. На каждом VLAN одна и та же цепочка: service-instance, encapsulation dot1q, rewrite pop 1, connect ip interface. В конце конфигурацию сохраняют командой write memory.',
      recap: ['Порт открывают командой port, внутри создают service-instance.', 'На ge0 кадр без тега: encapsulation untagged.', 'На ge1 каждый VLAN: encapsulation dot1q, rewrite pop 1, connect ip interface.', 'В конце конфигурацию сохраняют командой write memory.'],
      steps: [
        step('Откройте порт ge0.', ['port ge0'], function (s) { return s.port === 'ge0' && (s.mode === 'port' || s.mode === 'si'); }),
        step('Создайте service-instance ge0/isp.', ['service-instance ge0/isp'], function (s) { return s.si === 'ge0/isp' && s.mode === 'si'; }),
        step('Задайте на ge0 кадр без VLAN-тега.', ['encapsulation untagged'], function (s) { return s.encaps['ge0/isp'] === 'encapsulation untagged'; }),
        step('Подключите ge0/isp к интерфейсу isp.', ['connect ip interface isp'], function (s) { return linked(s, 'ge0/isp', 'isp'); }),
        step('Откройте порт ge1.', ['Сначала выйдите из текущего service-instance командой exit, затем port ge1.', 'exit', 'port ge1'], function (s) { return s.port === 'ge1' && (s.mode === 'port' || s.mode === 'si'); }),
        step('Создайте service-instance ge1/vl100.', ['service-instance ge1/vl100'], function (s) { return s.si === 'ge1/vl100' && s.mode === 'si'; }),
        step('Повесьте на ge1/vl100 VLAN 100.', ['encapsulation dot1q 100 exact'], function (s) { return s.encaps['ge1/vl100'] === 'encapsulation dot1q 100 exact'; }),
        step('Снимите VLAN-тег на ge1/vl100.', ['rewrite pop 1'], function (s) { return !!s.rewrites['ge1/vl100']; }),
        step('Подключите ge1/vl100 к интерфейсу vl100.', ['connect ip interface vl100'], function (s) { return linked(s, 'ge1/vl100', 'vl100'); }),
        step('Создайте service-instance ge1/vl200.', ['Сначала exit, затем service-instance ge1/vl200.', 'exit', 'service-instance ge1/vl200'], function (s) { return s.si === 'ge1/vl200' && s.mode === 'si'; }),
        step('Повесьте на ge1/vl200 VLAN 200.', ['encapsulation dot1q 200 exact'], function (s) { return s.encaps['ge1/vl200'] === 'encapsulation dot1q 200 exact'; }),
        step('Снимите VLAN-тег на ge1/vl200.', ['rewrite pop 1'], function (s) { return !!s.rewrites['ge1/vl200']; }),
        step('Подключите ge1/vl200 к интерфейсу vl200.', ['connect ip interface vl200'], function (s) { return linked(s, 'ge1/vl200', 'vl200'); }),
        step('Создайте service-instance ge1/vl999.', ['Сначала exit, затем service-instance ge1/vl999.', 'exit', 'service-instance ge1/vl999'], function (s) { return s.si === 'ge1/vl999' && s.mode === 'si'; }),
        step('Повесьте на ge1/vl999 VLAN 999.', ['encapsulation dot1q 999 exact'], function (s) { return s.encaps['ge1/vl999'] === 'encapsulation dot1q 999 exact'; }),
        step('Снимите VLAN-тег на ge1/vl999.', ['rewrite pop 1'], function (s) { return !!s.rewrites['ge1/vl999']; }),
        step('Подключите ge1/vl999 к интерфейсу vl999.', ['connect ip interface vl999'], function (s) { return linked(s, 'ge1/vl999', 'vl999'); }),
        step('Сохраните конфигурацию.', ['Сохранение выполняет write memory.', 'write memory'], function (s, cmd) { return cmd === 'write memory' && linked(s, 'ge1/vl999', 'vl999'); })
      ]
    },
    {
      id: 'hq-route',
      host: 'hq-rtr',
      title: 'Маршрут HQ-RTR',
      skill: 'Задать маршрут',
      goal: 'Шлюз HQ-RTR в сторону провайдера — 172.16.1.1. Маршрут по умолчанию пишут командой ip route 0.0.0.0/0 и адрес шлюза. После маршрута проверьте соседний роутер филиала: ping 172.16.2.2. Туннель GRE поднимают только когда этот пинг проходит. Если порт ge0 ещё не подключён, сначала вернитесь к уровню портов.',
      recap: ['Маршрут по умолчанию: ip route 0.0.0.0/0 <шлюз>.', 'Соседа проверяют ping. Без маршрута и порта проверка не проходит.'],
      steps: [
        step('Добавьте маршрут по умолчанию через 172.16.1.1.', ['Маршрут пишут в режиме настройки: ip route 0.0.0.0/0 и адрес шлюза.', 'ip route 0.0.0.0/0 172.16.1.1'], function (s) { return s.route === '172.16.1.1'; }),
        step('Проверьте доступность соседнего роутера 172.16.2.2.', ['Проверку делают командой ping. Без маршрута и привязки порта она не пройдёт.', 'ping 172.16.2.2'], function (s, cmd) { return cmd === 'ping 172.16.2.2' && s.route === '172.16.1.1' && linked(s, 'ge0/isp', 'isp'); })
      ]
    },
    {
      id: 'hq-user',
      host: 'hq-rtr',
      title: 'Учётка HQ-RTR',
      skill: 'Создать учётку',
      goal: 'Создайте администратора net_admin с паролем P@ssw0rd и ролью admin. Команда username net_admin открывает отдельный режим учётки. Внутри этого режима задают password и role admin. Потом из режима учётки выходят командой exit, иначе следующие команды настройки не примутся.',
      recap: ['username открывает режим учётки.', 'Внутри задают password и role admin, затем выходят через exit.'],
      steps: [
        step('Создайте пользователя net_admin.', ['username net_admin'], function (s) { return s.user === 'net_admin'; }),
        step('Задайте пароль P@ssw0rd.', ['В режиме учётки: password P@ssw0rd.', 'password P@ssw0rd'], function (s) { return s.password === 'P@ssw0rd'; }),
        step('Назначьте роль admin.', ['role admin'], function (s) {
          return s.user === 'net_admin' && s.password === 'P@ssw0rd' && s.role === 'admin';
        }),
        step('Выйдите из режима учётки.', ['exit'], function (s) {
          return s.role === 'admin' && s.mode !== 'account';
        })
      ]
    },
    {
      id: 'hq-gre',
      host: 'hq-rtr',
      title: 'GRE на HQ-RTR',
      skill: 'Настроить туннель',
      goal: 'GRE-туннель связывает HQ-RTR и BR-RTR поверх сети провайдера. На HQ-RTR туннель tunnel.0 получает адрес 10.10.10.1/30. Источник — свой адрес isp 172.16.1.2, назначение — адрес isp филиала 172.16.2.2, режим gre. Сначала открывают interface tunnel.0, затем задают адрес, затем поднимают сам туннель. Проверка — ping 10.10.10.2.',
      recap: ['Адрес туннеля задают как у обычного interface.', 'Сам туннель: ip tunnel <свой isp> <чужой isp> mode gre.', 'На экзамене второй конец поднимают на BR-RTR.'],
      steps: [
        step('Откройте интерфейс tunnel.0.', ['interface tunnel.0'], function (s) { return s.mode === 'if' && s.iface === 'tunnel.0'; }),
        step('Задайте tunnel.0 адрес 10.10.10.1/30.', ['ip address 10.10.10.1/30'], function (s) { return s.tunnelAddr === '10.10.10.1/30'; }),
        step('Поднимите GRE до 172.16.2.2.', ['ip tunnel 172.16.1.2 172.16.2.2 mode gre'], function (s) {
          return s.tunnelSrc === '172.16.1.2' && s.tunnelDst === '172.16.2.2';
        }),
        step('Проверьте туннель: ping 10.10.10.2', ['На экзамене сначала поднимают второй конец на BR-RTR. Здесь достаточно своей стороны.'], function (s, cmd) {
          return cmd === 'ping 10.10.10.2' && s.tunnelAddr === '10.10.10.1/30' && s.tunnelDst === '172.16.2.2';
        })
      ]
    },
    {
      id: 'hq-ospf',
      host: 'hq-rtr',
      title: 'OSPF на HQ-RTR',
      skill: 'Настроить OSPF',
      goal: 'OSPF на HQ-RTR должен обмениваться маршрутами только через туннель. Сначала включают router ospf 1 и запрещают Hello на всех интерфейсах командой passive-interface default. Затем Hello оставляют только на tunnel.0. Подсети туннеля и VLAN 100, 200, 999 объявляют в area 0. На tunnel.0 включают MD5: ключ 1, пароль P@ssw0rd. Без MD5 соседний роутер соседство не поднимет.',
      recap: ['router ospf 1, затем passive-interface default.', 'Hello оставляют только на tunnel.0.', 'Сети объявляют командой network ... area 0.', 'MD5: authentication в OSPF и ключ на tunnel.0.'],
      steps: [
        step('Включите OSPF 1.', ['router ospf 1'], function (s) { return s.ospf && s.mode === 'ospf'; }),
        step('Запретите Hello на всех интерфейсах.', ['passive-interface default'], function (s) { return s.ospfPassiveDefault; }),
        step('Разрешите Hello на tunnel.0.', ['no passive-interface tunnel.0'], function (s) {
          return s.ospfNoPassive.indexOf('tunnel.0') !== -1;
        }),
        step('Объявите сеть туннеля 10.10.10.0/30.', ['network 10.10.10.0/30 area 0'], function (s) { return s.ospfNets.indexOf('10.10.10.0/30') !== -1; }),
        step('Объявите сеть VLAN 100: 10.10.100.0/27.', ['network 10.10.100.0/27 area 0'], function (s) { return s.ospfNets.indexOf('10.10.100.0/27') !== -1; }),
        step('Объявите сеть VLAN 200: 10.10.200.0/28.', ['network 10.10.200.0/28 area 0'], function (s) { return s.ospfNets.indexOf('10.10.200.0/28') !== -1; }),
        step('Объявите сеть VLAN 999: 10.10.30.0/29.', ['network 10.10.30.0/29 area 0'], function (s) { return s.ospfNets.indexOf('10.10.30.0/29') !== -1; }),
        step('Включите MD5 для area 0.', ['area 0 authentication message-digest'], function (s) { return s.ospfAuth; }),
        step('Откройте интерфейс tunnel.0.', ['Сначала выйдите из OSPF командой exit, затем interface tunnel.0.', 'exit', 'interface tunnel.0'], function (s) { return s.mode === 'if' && s.iface === 'tunnel.0'; }),
        step('Включите MD5-аутентификацию на tunnel.0.', ['ip ospf authentication message-digest'], function (s, cmd) { return cmd === 'ip ospf authentication message-digest' && s.iface === 'tunnel.0'; }),
        step('Задайте ключ MD5 1 с паролем P@ssw0rd.', ['ip ospf message-digest-key 1 md5 P@ssw0rd'], function (s) { return s.ospfKeys['tunnel.0'] === 'P@ssw0rd'; })
      ]
    },
    {
      id: 'hq-nat',
      host: 'hq-rtr',
      title: 'NAT, DHCP и время',
      skill: 'Настроить NAT и DHCP',
      goal: 'На HQ-RTR нужно выпустить офис в интернет и раздать адреса клиентам. Интерфейс isp отмечают как outside, клиентские VLAN 100, 200 и 999 — как inside. Пул HQ 10.10.30.1-10.10.200.14 и правило overload выпускают внутренние адреса наружу. DHCP раздаёт VLAN 200: диапазон 10.10.200.2-10.10.200.14, маска 28, шлюз 10.10.200.1, DNS 10.10.100.2. В конце ставят часовой пояс utc+3.',
      recap: ['isp — ip nat outside, клиентские VLAN — ip nat inside.', 'Пул и правило overload выпускают офис наружу.', 'DHCP: пул, сервер, mask/gateway/dns, затем dhcp-server на vl200.', 'Часовой пояс: ntp timezone utc+3.'],
      steps: [
        step('Откройте интерфейс isp.', ['interface isp'], function (s) { return s.mode === 'if' && s.iface === 'isp'; }),
        step('Отметьте isp как outside.', ['ip nat outside'], function (s) { return s.natOutside.indexOf('isp') !== -1; }),
        step('Откройте интерфейс vl100.', ['exit', 'interface vl100'], function (s) { return s.mode === 'if' && s.iface === 'vl100'; }),
        step('Отметьте vl100 как inside.', ['ip nat inside'], function (s) { return s.natInside.indexOf('vl100') !== -1; }),
        step('Откройте интерфейс vl200.', ['exit', 'interface vl200'], function (s) { return s.mode === 'if' && s.iface === 'vl200'; }),
        step('Отметьте vl200 как inside.', ['ip nat inside'], function (s) { return s.natInside.indexOf('vl200') !== -1; }),
        step('Откройте интерфейс vl999.', ['exit', 'interface vl999'], function (s) { return s.mode === 'if' && s.iface === 'vl999'; }),
        step('Отметьте vl999 как inside.', ['ip nat inside'], function (s) { return s.natInside.indexOf('vl999') !== -1; }),
        step('Создайте пул HQ 10.10.30.1-10.10.200.14.', ['Сначала exit из интерфейса.', 'exit', 'ip nat pool HQ 10.10.30.1-10.10.200.14'], function (s) {
          return s.natPool === 'HQ 10.10.30.1-10.10.200.14';
        }),
        step('Включите правило overload через пул HQ.', ['ip nat source dynamic inside-to-outside pool HQ overload interface isp'], function (s) {
          return s.natRule;
        }),
        step('Создайте DHCP-пул VLAN200 с диапазоном 10.10.200.2-10.10.200.14.', ['ip pool VLAN200 10.10.200.2-10.10.200.14'], function (s) {
          return s.dhcpRange === '10.10.200.2-10.10.200.14';
        }),
        step('Откройте DHCP-сервер 1.', ['dhcp-server 1'], function (s) { return s.mode === 'dhcp' || s.mode === 'pool'; }),
        step('Откройте пул VLAN200 внутри DHCP-сервера.', ['pool VLAN200'], function (s) { return s.mode === 'pool'; }),
        step('Задайте маску 28.', ['mask 28'], function (s) { return s.dhcpMask === '28' || s.dhcpMask === '255.255.255.240'; }),
        step('Задайте шлюз 10.10.200.1.', ['gateway 10.10.200.1'], function (s) { return s.dhcpGw === '10.10.200.1'; }),
        step('Задайте DNS 10.10.100.2.', ['dns 10.10.100.2'], function (s) { return s.dhcpDns === '10.10.100.2'; }),
        step('Включите DHCP-сервер на интерфейсе vl200.', ['Выйдите в настройку, откройте vl200 и включите dhcp-server 1.', 'end', 'configure terminal', 'interface vl200', 'dhcp-server 1'], function (s) { return s.dhcpOn === 'vl200'; }),
        step('Поставьте часовой пояс utc+3.', ['ntp timezone utc+3'], function (s) { return s.tz === 'utc+3'; })
      ]
    },
    {
      id: 'br-base',
      host: 'br-rtr',
      title: 'База BR-RTR',
      skill: 'Задать имя и IP',
      goal: 'Вы на роутере филиала BR-RTR. Снова нужно enable и configure terminal: после перехода приглашение опять начинается с >. Задайте имя br-rtr. Адреса здесь два: isp 172.16.2.2/28 к провайдеру и fw 10.20.10.1/30 к межсетевому экрану. Оба порта ge0 и ge1 без VLAN-тега. Маршрут по умолчанию идёт через 172.16.2.1. В конце проверьте HQ-RTR командой ping 172.16.1.2.',
      recap: ['На филиале снова enable и configure terminal.', 'Два адреса: isp и fw.', 'Оба порта без VLAN-тега.', 'Маршрут через 172.16.2.1, проверка ping до HQ.'],
      steps: [
        step('Войдите в привилегированный режим.', ['enable'], function (s, cmd) { return cmd === 'enable' && s.mode !== 'user'; }),
        step('Откройте режим настройки.', ['configure terminal'], function (s) { return s.mode !== 'user' && s.mode !== 'priv'; }),
        step('Задайте имя br-rtr.', ['hostname br-rtr'], function (s) { return s.hostname === 'br-rtr'; }),
        step('Откройте интерфейс isp.', ['interface isp'], function (s) { return s.mode === 'if' && s.iface === 'isp'; }),
        step('Назначьте isp адрес 172.16.2.2/28.', ['ip address 172.16.2.2/28'], function (s) { return hasAddr(s, 'isp', '172.16.2.2/28'); }),
        step('Откройте интерфейс fw.', ['exit', 'interface fw'], function (s) { return s.mode === 'if' && s.iface === 'fw'; }),
        step('Назначьте fw адрес 10.20.10.1/30.', ['ip address 10.20.10.1/30'], function (s) { return hasAddr(s, 'fw', '10.20.10.1/30'); }),
        step('Откройте порт ge0.', ['exit', 'port ge0'], function (s) { return s.port === 'ge0' && (s.mode === 'port' || s.mode === 'si'); }),
        step('Создайте service-instance ge0/isp.', ['service-instance ge0/isp'], function (s) { return s.si === 'ge0/isp' && s.mode === 'si'; }),
        step('Задайте на ge0 кадр без VLAN-тега.', ['encapsulation untagged'], function (s) { return s.encaps['ge0/isp'] === 'encapsulation untagged'; }),
        step('Подключите ge0/isp к интерфейсу isp.', ['connect ip interface isp'], function (s) { return linked(s, 'ge0/isp', 'isp'); }),
        step('Откройте порт ge1.', ['exit', 'port ge1'], function (s) { return s.port === 'ge1' && (s.mode === 'port' || s.mode === 'si'); }),
        step('Создайте service-instance ge1/fw.', ['service-instance ge1/fw'], function (s) { return s.si === 'ge1/fw' && s.mode === 'si'; }),
        step('Задайте на ge1 кадр без VLAN-тега.', ['encapsulation untagged'], function (s) { return s.encaps['ge1/fw'] === 'encapsulation untagged'; }),
        step('Подключите ge1/fw к интерфейсу fw.', ['connect ip interface fw'], function (s) { return linked(s, 'ge1/fw', 'fw'); }),
        step('Добавьте маршрут по умолчанию через 172.16.2.1.', ['Сначала выйдите в режим настройки.', 'end', 'configure terminal', 'ip route 0.0.0.0/0 172.16.2.1'], function (s) { return s.route === '172.16.2.1'; }),
        step('Проверьте доступность HQ-RTR: ping 172.16.1.2.', ['Проверку делают командой ping.', 'ping 172.16.1.2'], function (s, cmd) {
          return cmd === 'ping 172.16.1.2' && s.route === '172.16.2.1';
        })
      ]
    },
    {
      id: 'br-gre',
      host: 'br-rtr',
      title: 'GRE и OSPF BR-RTR',
      skill: 'Настроить туннель',
      goal: 'На филиале поднимают второй конец того же туннеля. Адрес tunnel.0 здесь 10.10.10.2/30, источник 172.16.2.2, назначение 172.16.1.2, режим gre. OSPF на филиале пускает Hello не только в туннель, но и на fw: туда смотрит межсетевой экран. MD5 ставят на оба интерфейса, ключ 1, пароль P@ssw0rd.',
      recap: ['Второй конец туннеля зеркалит HQ: другие адреса, тот же mode gre.', 'Hello на филиале нужны на tunnel.0 и fw.', 'MD5 ставят на оба интерфейса.'],
      steps: [
        step('Откройте интерфейс tunnel.0.', ['interface tunnel.0'], function (s) { return s.mode === 'if' && s.iface === 'tunnel.0'; }),
        step('Задайте tunnel.0 адрес 10.10.10.2/30.', ['ip address 10.10.10.2/30'], function (s) { return s.tunnelAddr === '10.10.10.2/30'; }),
        step('Поднимите GRE до HQ-RTR.', ['ip tunnel 172.16.2.2 172.16.1.2 mode gre'], function (s) {
          return s.tunnelSrc === '172.16.2.2' && s.tunnelDst === '172.16.1.2';
        }),
        step('Включите OSPF 1.', ['exit', 'router ospf 1'], function (s) { return s.ospf && s.mode === 'ospf'; }),
        step('Запретите Hello на всех интерфейсах.', ['passive-interface default'], function (s) { return s.ospfPassiveDefault; }),
        step('Разрешите Hello на tunnel.0.', ['no passive-interface tunnel.0'], function (s) { return s.ospfNoPassive.indexOf('tunnel.0') !== -1; }),
        step('Разрешите Hello на fw.', ['no passive-interface fw'], function (s) { return s.ospfNoPassive.indexOf('fw') !== -1; }),
        step('Объявите сеть туннеля 10.10.10.0/30.', ['network 10.10.10.0/30 area 0'], function (s) { return s.ospfNets.indexOf('10.10.10.0/30') !== -1; }),
        step('Объявите сеть fw 10.20.10.0/30.', ['network 10.20.10.0/30 area 0'], function (s) { return s.ospfNets.indexOf('10.20.10.0/30') !== -1; }),
        step('Включите MD5 для area 0.', ['area 0 authentication message-digest'], function (s) { return s.ospfAuth; }),
        step('Откройте интерфейс tunnel.0.', ['exit', 'interface tunnel.0'], function (s) { return s.mode === 'if' && s.iface === 'tunnel.0'; }),
        step('Включите MD5-аутентификацию на tunnel.0.', ['ip ospf authentication message-digest'], function (s, cmd) { return cmd === 'ip ospf authentication message-digest' && s.iface === 'tunnel.0'; }),
        step('Задайте на tunnel.0 ключ MD5 1 с паролем P@ssw0rd.', ['ip ospf message-digest-key 1 md5 P@ssw0rd'], function (s) { return s.ospfKeys['tunnel.0'] === 'P@ssw0rd'; }),
        step('Откройте интерфейс fw.', ['exit', 'interface fw'], function (s) { return s.mode === 'if' && s.iface === 'fw'; }),
        step('Включите MD5-аутентификацию на fw.', ['ip ospf authentication message-digest'], function (s, cmd) { return cmd === 'ip ospf authentication message-digest' && s.iface === 'fw'; }),
        step('Задайте на fw ключ MD5 1 с паролем P@ssw0rd.', ['ip ospf message-digest-key 1 md5 P@ssw0rd'], function (s) { return s.ospfKeys.fw === 'P@ssw0rd'; })
      ]
    },
    {
      id: 'br-nat',
      host: 'br-rtr',
      title: 'NAT и время BR-RTR',
      skill: 'Настроить NAT',
      goal: 'На филиале NAT проще: isp — outside, fw — inside. Пул BR 10.20.10.1-10.20.30.6 должен включать адрес Ideco, иначе филиал не выйдет наружу. После правила overload создайте ту же учётку net_admin с паролем P@ssw0rd и ролью admin, затем поставьте часовой пояс utc+3.',
      recap: ['На филиале inside только fw.', 'Пул BR: 10.20.10.1-10.20.30.6.', 'Учётка net_admin и utc+3 закрывают тему.'],
      steps: [
        step('Откройте интерфейс isp.', ['interface isp'], function (s) { return s.mode === 'if' && s.iface === 'isp'; }),
        step('Отметьте isp как outside.', ['ip nat outside'], function (s) { return s.natOutside.indexOf('isp') !== -1; }),
        step('Откройте интерфейс fw.', ['exit', 'interface fw'], function (s) { return s.mode === 'if' && s.iface === 'fw'; }),
        step('Отметьте fw как inside.', ['ip nat inside'], function (s) { return s.natInside.indexOf('fw') !== -1; }),
        step('Создайте пул BR 10.20.10.1-10.20.30.6.', ['exit', 'ip nat pool BR 10.20.10.1-10.20.30.6'], function (s) {
          return s.natPool === 'BR 10.20.10.1-10.20.30.6';
        }),
        step('Включите правило overload через пул BR.', ['ip nat source dynamic inside-to-outside pool BR overload interface isp'], function (s) {
          return s.natRule;
        }),
        step('Создайте пользователя net_admin.', ['username net_admin'], function (s) { return s.user === 'net_admin'; }),
        step('Задайте пароль P@ssw0rd.', ['password P@ssw0rd'], function (s) { return s.password === 'P@ssw0rd'; }),
        step('Назначьте роль admin.', ['role admin'], function (s) { return s.role === 'admin'; }),
        step('Выйдите из режима учётки.', ['exit'], function (s) { return s.role === 'admin' && s.mode !== 'account'; }),
        step('Поставьте часовой пояс utc+3.', ['ntp timezone utc+3'], function (s) { return s.tz === 'utc+3'; })
      ]
    }
  ];

  const icons = {
    'hq-start': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>',
    'hq-addr': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
    'hq-ports': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 8h6v8H4zM14 8h6v8h-6z"/><path d="M10 12h4"/></svg>',
    'hq-route': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="6" cy="12" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="18" cy="18" r="2"/><path d="M8 12h6l2-4M14 12l2 4"/></svg>',
    'hq-user': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="3"/><path d="M5 19c1.5-3 4-4.5 7-4.5S17.5 16 19 19"/></svg>',
    'hq-gre': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 12h16"/><path d="M8 8v8M16 8v8"/></svg>',
    'hq-ospf': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><circle cx="5" cy="7" r="2"/><circle cx="19" cy="7" r="2"/><circle cx="12" cy="20" r="2"/><path d="M7 8.5 10 10.5M17 8.5 14 10.5M12 15v3"/></svg>',
    'hq-nat': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l8 4v6c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V7z"/></svg>',
    'br-base': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/></svg>',
    'br-gre': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h16M4 17h16"/><path d="M8 7v10M16 7v10"/></svg>',
    'br-nat': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/><path d="M12 8v5l3 2"/></svg>'
  };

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
    return host + '#';
  }

  function needConfig(s) {
    return s.mode === 'config' || s.mode === 'if' || s.mode === 'port' || s.mode === 'si' || s.mode === 'ospf' || s.mode === 'account' || s.mode === 'dhcp' || s.mode === 'pool';
  }

  function run(raw) {
    const s = box();
    const cmd = normalize(raw);
    if (!cmd) return '';
    if (cmd === 'help') {
      return 'enable, configure terminal, hostname, interface, ip address, port, service-instance, connect ip interface, ip route, ping, username, interface tunnel.0, router ospf, ip nat, dhcp-server, ntp timezone, write memory, show, exit, end';
    }
    if (cmd === 'enable') {
      if (s.mode === 'user') s.mode = 'priv';
      return '';
    }
    if (cmd === 'configure terminal' || cmd === 'conf t') {
      if (s.mode === 'priv' || s.mode === 'config') s.mode = 'config';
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
      else if (s.mode === 'if' || s.mode === 'port' || s.mode === 'ospf' || s.mode === 'account' || s.mode === 'dhcp') s.mode = 'config';
      else if (s.mode === 'config') s.mode = 'priv';
      else if (s.mode === 'priv') s.mode = 'user';
      s.iface = s.mode === 'if' ? s.iface : '';
      return '';
    }
    if (cmd.indexOf('hostname ') === 0 && needConfig(s)) {
      s.hostname = cmd.slice(9);
      s.mode = 'config';
      return '';
    }
    if (cmd.indexOf('ip domain-name ') === 0 && needConfig(s)) {
      s.domain = cmd.slice(15);
      return '';
    }
    if (cmd.indexOf('ip name-server ') === 0 && needConfig(s)) {
      s.nameserver = cmd.slice(15);
      return '';
    }
    if (cmd.indexOf('interface ') === 0 && needConfig(s)) {
      s.iface = cmd.slice(10);
      s.mode = 'if';
      return '';
    }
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
    if (cmd.indexOf('port ') === 0 && needConfig(s)) {
      s.port = cmd.slice(5);
      s.mode = 'port';
      return '';
    }
    if (cmd.indexOf('service-instance ') === 0 && (s.mode === 'port' || s.mode === 'si')) {
      s.si = cmd.slice(17);
      s.mode = 'si';
      return '';
    }
    if ((cmd === 'encapsulation untagged' || cmd.indexOf('encapsulation dot1q ') === 0) && s.mode === 'si') {
      s.encaps[s.si] = cmd;
      return '';
    }
    if (cmd === 'rewrite pop 1' && s.mode === 'si') {
      s.rewrites[s.si] = true;
      return '';
    }
    if (cmd.indexOf('connect ip interface ') === 0 && s.mode === 'si') {
      s.links[s.si] = cmd.slice(21);
      return '';
    }
    if (cmd.indexOf('ip route 0.0.0.0/0 ') === 0 && needConfig(s)) {
      s.route = cmd.slice(19);
      s.mode = 'config';
      return '';
    }
    if (cmd.indexOf('username ') === 0 && needConfig(s)) {
      s.user = cmd.slice(9);
      s.mode = 'account';
      return '';
    }
    if (cmd.indexOf('password ') === 0 && s.mode === 'account') {
      s.password = cmd.slice(9);
      return '';
    }
    if (cmd.indexOf('role ') === 0 && s.mode === 'account') {
      s.role = cmd.slice(5);
      return '';
    }
    if (cmd === 'router ospf 1' && needConfig(s)) {
      s.ospf = true;
      s.mode = 'ospf';
      return '';
    }
    if (cmd === 'passive-interface default' && s.mode === 'ospf') {
      s.ospfPassiveDefault = true;
      return '';
    }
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
    if (cmd === 'area 0 authentication message-digest' && s.mode === 'ospf') {
      s.ospfAuth = true;
      return '';
    }
    if (cmd === 'ip ospf authentication message-digest' && s.mode === 'if') return '';
    if (cmd.indexOf('ip ospf message-digest-key 1 md5 ') === 0 && s.mode === 'if') {
      s.ospfKeys[s.iface] = cmd.slice(33);
      return '';
    }
    if (cmd === 'ip nat outside' && s.mode === 'if') {
      if (s.natOutside.indexOf(s.iface) === -1) s.natOutside.push(s.iface);
      return '';
    }
    if (cmd === 'ip nat inside' && s.mode === 'if') {
      if (s.natInside.indexOf(s.iface) === -1) s.natInside.push(s.iface);
      return '';
    }
    if (cmd.indexOf('ip nat pool ') === 0 && needConfig(s)) {
      s.natPool = cmd.slice(12);
      s.mode = 'config';
      return '';
    }
    if (cmd.indexOf('ip nat source dynamic inside-to-outside pool ') === 0 && needConfig(s)) {
      s.natRule = true;
      return '';
    }
    if (cmd.indexOf('ip pool ') === 0 && needConfig(s)) {
      const parts = cmd.split(' ');
      s.dhcpPool = parts[2];
      s.dhcpRange = parts[3] || '';
      s.mode = 'config';
      return '';
    }
    if (cmd === 'dhcp-server 1' && s.mode === 'if') {
      s.dhcpOn = s.iface;
      return '';
    }
    if (cmd === 'dhcp-server 1' && needConfig(s)) {
      s.mode = 'dhcp';
      return '';
    }
    if (cmd.indexOf('pool ') === 0 && s.mode === 'dhcp') {
      s.mode = 'pool';
      return '';
    }
    if (cmd.indexOf('mask ') === 0 && s.mode === 'pool') {
      s.dhcpMask = cmd.slice(5);
      return '';
    }
    if (cmd.indexOf('gateway ') === 0 && s.mode === 'pool') {
      s.dhcpGw = cmd.slice(8);
      return '';
    }
    if (cmd.indexOf('dns ') === 0 && s.mode === 'pool') {
      s.dhcpDns = cmd.slice(4);
      return '';
    }
    if (cmd.indexOf('domain-name ') === 0 && s.mode === 'pool') {
      s.dhcpDomain = cmd.slice(12);
      return '';
    }
    if (cmd.indexOf('ntp timezone ') === 0 && needConfig(s)) {
      s.tz = cmd.slice(13);
      s.mode = 'config';
      return '';
    }
    if (cmd === 'write memory' || cmd === 'write') return 'Конфигурация сохранена.';
    if (cmd === 'show ip interface brief') {
      const names = Object.keys(s.ifaces);
      if (s.tunnelAddr) names.push('tunnel.0');
      return names.map(function (name) {
        const addr = name === 'tunnel.0' ? s.tunnelAddr : s.ifaces[name];
        const up = name === 'tunnel.0' ? !!s.tunnelDst : Object.keys(s.links).some(function (si) { return s.links[si] === name; });
        return name + '  ' + addr + (up ? '  up' : '  down');
      }).join('\n') || 'интерфейсов нет';
    }
    if (cmd === 'show ip route') {
      return s.route ? 'S*  0.0.0.0/0 via ' + s.route : 'маршрута по умолчанию нет';
    }
    if (cmd === 'show running-config' || cmd === 'show run') {
      const lines = ['hostname ' + s.hostname];
      if (s.domain) lines.push('ip domain-name ' + s.domain);
      if (s.nameserver) lines.push('ip name-server ' + s.nameserver);
      Object.keys(s.ifaces).forEach(function (name) {
        lines.push('interface ' + name);
        lines.push(' ip address ' + s.ifaces[name]);
        if (s.natOutside.indexOf(name) !== -1) lines.push(' ip nat outside');
        if (s.natInside.indexOf(name) !== -1) lines.push(' ip nat inside');
        if (s.dhcpOn === name) lines.push(' dhcp-server 1');
      });
      if (s.tunnelAddr) {
        lines.push('interface tunnel.0');
        lines.push(' ip address ' + s.tunnelAddr);
        if (s.tunnelSrc && s.tunnelDst) lines.push(' ip tunnel ' + s.tunnelSrc + ' ' + s.tunnelDst + ' mode gre');
        if (s.ospfKeys['tunnel.0']) lines.push(' ip ospf message-digest-key 1 md5 ' + s.ospfKeys['tunnel.0']);
      }
      Object.keys(s.links).forEach(function (si) {
        lines.push('service-instance ' + si);
        if (s.encaps[si]) lines.push(' ' + s.encaps[si]);
        if (s.rewrites[si]) lines.push(' rewrite pop 1');
        lines.push(' connect ip interface ' + s.links[si]);
      });
      if (s.route) lines.push('ip route 0.0.0.0/0 ' + s.route);
      if (s.user) lines.push('username ' + s.user + (s.role ? ' role ' + s.role : ''));
      if (s.ospf) {
        lines.push('router ospf 1');
        if (s.ospfPassiveDefault) lines.push(' passive-interface default');
        s.ospfNoPassive.forEach(function (name) { lines.push(' no passive-interface ' + name); });
        s.ospfNets.forEach(function (net) { lines.push(' network ' + net + ' area 0'); });
        if (s.ospfAuth) lines.push(' area 0 authentication message-digest');
      }
      if (s.natPool) lines.push('ip nat pool ' + s.natPool);
      if (s.natRule) lines.push('ip nat source dynamic inside-to-outside pool ' + (s.natPool.split(' ')[0] || '') + ' overload interface isp');
      if (s.dhcpPool) lines.push('ip pool ' + s.dhcpPool + ' ' + s.dhcpRange);
      if (s.tz) lines.push('ntp timezone ' + s.tz);
      return lines.join('\n');
    }
    if (cmd.indexOf('ping ') === 0) {
      const target = cmd.slice(5);
      if (!s.route) return 'ping: нет маршрута по умолчанию';
      if (target === '172.16.1.2') s._pingHq = true;
      return 'PING ' + target + ': 5 packets transmitted, 5 received';
    }
    if (cmd.indexOf('show ') === 0) return 'Для проверки используйте show ip interface brief, show ip route или show running-config.';
    if (!needConfig(s) && s.mode !== 'priv') return 'Сначала enable, затем configure terminal.';
    return cmd.split(' ')[0] + ': команда не поддерживается в тренажёре. help — список.';
  }

  window.TrainerApp = {
    id: 'eco-v3',
    tasks: tasks,
    icons: icons,
    stand: [
      { title: 'HQ-RTR', rows: [['isp', '172.16.1.2/28, ge0 untagged'], ['vl100', '10.10.100.1/27, VLAN 100'], ['vl200', '10.10.200.1/28, VLAN 200, DHCP'], ['vl999', '10.10.30.1/29, VLAN 999'], ['tunnel.0', '10.10.10.1/30 → 172.16.2.2'], ['шлюз', '172.16.1.1']] },
      { title: 'BR-RTR', rows: [['isp', '172.16.2.2/28, ge0 untagged'], ['fw', '10.20.10.1/30, ge1 untagged'], ['tunnel.0', '10.10.10.2/30 → 172.16.1.2'], ['шлюз', '172.16.2.1']] },
      { title: 'Общее', rows: [['учётка', 'net_admin / P@ssw0rd / admin'], ['OSPF', 'area 0, MD5 ключ 1'], ['время', 'utc+3']] }
    ],
    cheatSheet: [
      'enable',
      'configure terminal',
      'hostname <имя>',
      'interface <имя>',
      'ip address <адрес/маска>',
      'exit',
      'port <порт>',
      'service-instance <порт/имя>',
      'encapsulation untagged | encapsulation dot1q <vlan> exact',
      'rewrite pop 1',
      'connect ip interface <имя>',
      'ip route 0.0.0.0/0 <шлюз>',
      'interface tunnel.0',
      'ip tunnel <src> <dst> mode gre',
      'router ospf 1',
      'passive-interface default',
      'no passive-interface <имя>',
      'network <сеть> area 0',
      'ip nat outside / ip nat inside',
      'ip nat pool ...',
      'ip nat source dynamic inside-to-outside pool ... overload interface isp',
      'dhcp-server 1 / pool / mask / gateway / dns',
      'ntp timezone utc+3',
      'write memory',
      'show running-config'
    ],
    scene: function (task) {
      const hq = devices['hq-rtr'];
      const br = devices['br-rtr'];
      const on = function (host) { return task.host === host ? 'var(--accent)' : 'var(--muted)'; };
      return '<svg viewBox="0 0 320 128" role="img" aria-label="Схема стенда">' +
        '<rect x="10" y="18" width="110" height="58" rx="14" fill="' + (task.host === 'hq-rtr' ? 'var(--scene-bg)' : 'var(--surface)') + '" stroke="' + on('hq-rtr') + '" stroke-width="2"/>' +
        '<text x="65" y="40" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text)">HQ-RTR</text>' +
        '<text x="65" y="56" text-anchor="middle" font-size="9" fill="var(--muted)">' + (hq.ifaces.isp || 'isp без адреса') + '</text>' +
        '<rect x="200" y="18" width="110" height="58" rx="14" fill="' + (task.host === 'br-rtr' ? 'var(--scene-bg)' : 'var(--surface)') + '" stroke="' + on('br-rtr') + '" stroke-width="2"/>' +
        '<text x="255" y="40" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text)">BR-RTR</text>' +
        '<text x="255" y="56" text-anchor="middle" font-size="9" fill="var(--muted)">' + (br.ifaces.isp || 'isp без адреса') + '</text>' +
        '<path d="M120 47h80" stroke="var(--accent)" stroke-width="3" stroke-dasharray="' + (hq.tunnelDst && br.tunnelDst ? '0' : '6 5') + '"/>' +
        '<text x="160" y="40" text-anchor="middle" font-size="9" fill="var(--accent)">' + (hq.tunnelDst && br.tunnelDst ? 'GRE' : 'туннель') + '</text>' +
        '<text x="160" y="108" text-anchor="middle" font-size="10" fill="var(--muted)">Сейчас работаете на ' + (task.host === 'hq-rtr' ? 'HQ-RTR' : 'BR-RTR') + '</text>' +
        '</svg>';
    },
    facts: function (task) {
      const s = devices[task.host];
      const modeName = { user: '>', priv: '#', config: 'настройка' }[s.mode] || s.mode;
      if (task.id === 'hq-start') {
        return [
          { label: 'Режим', value: modeName, done: s.mode !== 'user' },
          { label: 'Имя', value: s.hostname, done: s.hostname === 'hq-rtr' },
          { label: 'Домен', value: s.domain || 'не задан', done: s.domain === 'study.domer.org' },
          { label: 'DNS', value: s.nameserver || 'не задан', done: s.nameserver === '10.10.100.2' }
        ];
      }
      if (task.id === 'hq-addr') {
        return ['isp', 'vl100', 'vl200', 'vl999'].map(function (name) {
          return { label: name, value: s.ifaces[name] || 'нет адреса', done: !!s.ifaces[name] };
        });
      }
      if (task.id === 'hq-ports') {
        return [
          { label: 'ge0', value: s.links['ge0/isp'] ? 'isp подключён' : 'не подключён', done: !!s.links['ge0/isp'] },
          { label: 'VLAN 100', value: s.links['ge1/vl100'] ? 'vl100 подключён' : 'не подключён', done: !!s.links['ge1/vl100'] },
          { label: 'VLAN 200', value: s.links['ge1/vl200'] ? 'vl200 подключён' : 'не подключён', done: !!s.links['ge1/vl200'] },
          { label: 'VLAN 999', value: s.links['ge1/vl999'] ? 'vl999 подключён' : 'не подключён', done: !!s.links['ge1/vl999'] }
        ];
      }
      if (task.id === 'hq-route') {
        return [
          { label: 'Шлюз', value: s.route || 'не задан', done: s.route === '172.16.1.1' },
          { label: 'Порт isp', value: s.links['ge0/isp'] ? 'подключён' : 'не подключён', done: !!s.links['ge0/isp'] }
        ];
      }
      if (task.id === 'hq-user') {
        return [
          { label: 'Учётка', value: s.user || 'нет', done: s.user === 'net_admin' },
          { label: 'Роль', value: s.role || 'не задана', done: s.role === 'admin' }
        ];
      }
      if (task.id === 'hq-gre') {
        return [
          { label: 'tunnel.0', value: s.tunnelAddr || 'нет адреса', done: s.tunnelAddr === '10.10.10.1/30' },
          { label: 'GRE', value: s.tunnelDst ? s.tunnelSrc + ' → ' + s.tunnelDst : 'не поднят', done: s.tunnelDst === '172.16.2.2' }
        ];
      }
      if (task.id === 'hq-ospf') {
        return [
          { label: 'OSPF', value: s.ospf ? 'включён' : 'выключен', done: s.ospf },
          { label: 'Сети', value: s.ospfNets.length ? s.ospfNets.length + ' из 4' : 'не объявлены', done: s.ospfNets.length === 4 },
          { label: 'MD5', value: s.ospfKeys['tunnel.0'] ? 'ключ задан' : 'нет ключа', done: !!s.ospfKeys['tunnel.0'] }
        ];
      }
      if (task.id === 'hq-nat') {
        return [
          { label: 'NAT', value: s.natRule ? 'правило есть' : 'нет правила', done: s.natRule },
          { label: 'DHCP', value: s.dhcpOn || 'выключен', done: s.dhcpOn === 'vl200' },
          { label: 'Время', value: s.tz || 'не задано', done: s.tz === 'utc+3' }
        ];
      }
      if (task.id === 'br-base') {
        return [
          { label: 'Имя', value: s.hostname, done: s.hostname === 'br-rtr' },
          { label: 'isp', value: s.ifaces.isp || 'нет адреса', done: !!s.ifaces.isp },
          { label: 'fw', value: s.ifaces.fw || 'нет адреса', done: !!s.ifaces.fw },
          { label: 'Шлюз', value: s.route || 'не задан', done: s.route === '172.16.2.1' }
        ];
      }
      if (task.id === 'br-gre') {
        return [
          { label: 'tunnel.0', value: s.tunnelAddr || 'нет адреса', done: s.tunnelAddr === '10.10.10.2/30' },
          { label: 'GRE', value: s.tunnelDst ? s.tunnelSrc + ' → ' + s.tunnelDst : 'не поднят', done: s.tunnelDst === '172.16.1.2' },
          { label: 'OSPF', value: s.ospf ? 'включён' : 'выключен', done: s.ospf }
        ];
      }
      return [
        { label: 'NAT', value: s.natRule ? 'правило есть' : 'нет правила', done: s.natRule },
        { label: 'Учётка', value: s.user || 'нет', done: s.user === 'net_admin' },
        { label: 'Время', value: s.tz || 'не задано', done: s.tz === 'utc+3' }
      ];
    },
    place: function (task) { return task.host === 'hq-rtr' ? 'HQ-RTR' : 'BR-RTR'; },
    prompt: promptText,
    intro: function (task) {
      return 'Вы на ' + (task.host === 'hq-rtr' ? 'HQ-RTR' : 'BR-RTR') + '. Смотрите приглашение: > обычный режим, # привилегированный, (config)# настройка. Tab дополняет команду, help показывает список.';
    },
    enter: function (task) { activeId = task.host; },
    run: run,
    complete: function (value) {
      const vocab = [
        'enable', 'configure terminal', 'hostname', 'ip domain-name', 'ip name-server', 'interface', 'ip address',
        'port', 'service-instance', 'encapsulation untagged', 'encapsulation dot1q', 'rewrite pop 1',
        'connect ip interface', 'ip route', 'ping', 'username', 'password', 'role admin', 'interface tunnel.0',
        'ip tunnel', 'router ospf 1', 'passive-interface default', 'no passive-interface', 'network',
        'area 0 authentication message-digest', 'ip ospf authentication message-digest',
        'ip ospf message-digest-key 1 md5', 'ip nat outside', 'ip nat inside', 'ip nat pool',
        'ip nat source dynamic inside-to-outside pool', 'ip pool', 'dhcp-server 1', 'mask', 'gateway', 'dns',
        'domain-name', 'ntp timezone utc+3', 'write memory', 'show ip interface brief', 'exit', 'end', 'help',
        'study.domer.org', 'hq-rtr', 'br-rtr'
      ];
      const raw = String(value || '');
      const match = raw.match(/^(.*?)(\S*)$/);
      const head = match ? match[1] : '';
      const tail = match ? match[2] : raw;
      if (!tail) {
        const lineHits = vocab.filter(function (item) { return item.indexOf(raw.trim()) === 0 && item !== raw.trim(); });
        if (lineHits.length === 1) return lineHits[0] + (raw.slice(-1) === ' ' ? '' : '');
        return null;
      }
      const hits = vocab.filter(function (item) { return item.indexOf(tail) === 0 && item !== tail; });
      if (!hits.length) {
        const lineHits = vocab.filter(function (item) { return item.indexOf(raw) === 0 && item !== raw; });
        if (lineHits.length === 1) return lineHits[0];
        return null;
      }
      if (hits.length === 1) return head + hits[0];
      return { value: raw, list: hits };
    },
    snapshot: function () { return JSON.parse(JSON.stringify({ devices: devices, activeId: activeId })); },
    restore: function (data) {
      if (!data || !data.devices) return;
      Object.keys(devices).forEach(function (key) {
        if (data.devices[key]) {
          devices[key] = data.devices[key];
          if (!devices[key].encaps) devices[key].encaps = {};
          if (!devices[key].rewrites) devices[key].rewrites = {};
        }
      });
      if (data.activeId) activeId = data.activeId;
    },
    stepOk: function (taskIndex, stepIndex, raw) {
      activeId = tasks[taskIndex].host;
      return tasks[taskIndex].steps[stepIndex].check(box(), normalize(raw));
    },
    reset: function (task) {
      const s = devices[task.host];
      const blank = fresh(task.host);
      if (task.id === 'hq-start') {
        s.hostname = blank.hostname;
        s.domain = '';
        s.nameserver = '';
        s.mode = 'user';
      }
      if (task.id === 'hq-addr' || task.id === 'br-base') {
        s.ifaces = {};
        s.iface = '';
      }
      if (task.id === 'hq-ports' || task.id === 'br-base') {
        s.links = {};
        s.encaps = {};
        s.rewrites = {};
        s.port = '';
        s.si = '';
      }
      if (task.id === 'hq-route' || task.id === 'br-base') s.route = '';
      if (task.id === 'hq-user' || task.id === 'br-nat') {
        s.user = '';
        s.password = '';
        s.role = '';
      }
      if (task.id === 'hq-gre' || task.id === 'br-gre') {
        s.tunnelAddr = '';
        s.tunnelSrc = '';
        s.tunnelDst = '';
      }
      if (task.id === 'hq-ospf' || task.id === 'br-gre') {
        s.ospf = false;
        s.ospfPassiveDefault = false;
        s.ospfNoPassive = [];
        s.ospfNets = [];
        s.ospfAuth = false;
        s.ospfKeys = {};
      }
      if (task.id === 'hq-nat' || task.id === 'br-nat') {
        s.natOutside = [];
        s.natInside = [];
        s.natPool = '';
        s.natRule = false;
        s.dhcpPool = '';
        s.dhcpRange = '';
        s.dhcpMask = '';
        s.dhcpGw = '';
        s.dhcpDns = '';
        s.dhcpOn = '';
        s.tz = '';
      }
      if (task.id === 'br-base') {
        s.hostname = blank.hostname;
        s.mode = 'user';
      }
      if (task.id === 'br-nat') s.tz = '';
    }
  };
})();
