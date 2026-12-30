(function () {
  function fresh() {
    return {
      hostname: 'localhost',
      cwd: '/root',
      timezone: 'UTC',
      address: '10.0.0.10/24',
      sshPort: '22',
      sshRestarted: false,
      users: { root: { uid: 0, password: true } },
      nodes: {
        '/': 'dir',
        '/root': 'dir',
        '/etc': 'dir',
        '/home': 'dir',
        '/tmp': 'dir',
        '/etc/hostname': 'localhost\n',
        '/etc/sysconfig/network': 'HOSTNAME=localhost\n',
        '/etc/openssh/sshd_config': 'Port 22\n',
        '/etc/passwd': 'root:x:0:0:root:/root:/bin/bash\n'
      },
      modes: {
        '/root': '755',
        '/etc/hostname': '644',
        '/etc/sysconfig/network': '644',
        '/etc/openssh/sshd_config': '600'
      },
      owners: {
        '/root': 'root',
        '/etc/hostname': 'root',
        '/etc/sysconfig/network': 'root',
        '/etc/openssh/sshd_config': 'root'
      }
    };
  }

  let state = fresh();

  function step(text, hints, check) {
    return { text: text, hints: hints, check: check };
  }

  function normalize(cmd) {
    return String(cmd || '').replace(/^\s*sudo\s+/, '').replace(/\s+/g, ' ').trim();
  }

  function unquote(s) {
    return String(s || '').replace(/^["']|["']$/g, '');
  }

  function resolve(path) {
    if (!path) return state.cwd;
    let raw = path.charAt(0) === '/' ? path : state.cwd + '/' + path;
    const parts = [];
    raw.split('/').forEach(function (part) {
      if (!part || part === '.') return;
      if (part === '..') parts.pop();
      else parts.push(part);
    });
    return '/' + parts.join('/');
  }

  function parent(path) {
    if (path === '/') return '/';
    return path.replace(/\/[^/]+$/, '') || '/';
  }

  function base(path) {
    return path.split('/').filter(Boolean).pop() || '/';
  }

  function isDir(path) {
    return state.nodes[path] === 'dir';
  }

  function exists(path) {
    return Object.prototype.hasOwnProperty.call(state.nodes, path);
  }

  function listDir(path) {
    const prefix = path === '/' ? '/' : path + '/';
    return Object.keys(state.nodes).filter(function (key) {
      return key !== path && key.indexOf(prefix) === 0 && key.slice(prefix.length).indexOf('/') === -1;
    }).map(base).sort();
  }

  function ensureDir(path) {
    if (!exists(path)) state.nodes[path] = 'dir';
  }

  const tasks = [
    {
      id: 'look',
      title: 'Осмотритесь',
      skill: 'Первые команды',
      goal: 'Сначала просто посмотрите, где вы находитесь. Три короткие команды ничего не меняют: они показывают каталог, пользователя и имя машины.',
      recap: ['pwd печатает текущий каталог.', 'whoami печатает имя пользователя.', 'hostname печатает имя машины.'],
      steps: [
        step('Узнайте текущий каталог командой pwd.', ['pwd'], function (s, cmd) { return cmd === 'pwd'; }),
        step('Узнайте, под кем вы вошли: whoami.', ['whoami'], function (s, cmd) { return cmd === 'whoami'; }),
        step('Посмотрите имя машины: hostname.', ['hostname'], function (s, cmd) { return cmd === 'hostname'; })
      ]
    },
    {
      id: 'name',
      title: 'Имя машины',
      skill: 'Переименовать',
      goal: 'Машину можно переименовать. Сначала имя меняют командой, потом ту же строку записывают в файл, иначе после перезагрузки вернётся localhost.',
      recap: ['hostnamectl set-hostname меняет имя сразу.', 'В /etc/sysconfig/network пишут HOSTNAME=linux-box.', 'Проверка — снова hostname.'],
      steps: [
        step('Смените имя на linux-box.', ['hostnamectl set-hostname linux-box'], function (s) { return s.hostname === 'linux-box'; }),
        step('Запишите HOSTNAME=linux-box в /etc/sysconfig/network.', ['echo "HOSTNAME=linux-box" > /etc/sysconfig/network'], function (s) {
          return /HOSTNAME=linux-box/.test(s.nodes['/etc/sysconfig/network'] || '');
        }),
        step('Проверьте имя командой hostname.', ['hostname'], function (s, cmd) { return cmd === 'hostname' && s.hostname === 'linux-box'; })
      ]
    },
    {
      id: 'dirs',
      title: 'Каталоги',
      skill: 'Ходить по папкам',
      goal: 'Каталог — это папка. ls показывает содержимое, mkdir создаёт папку, cd переходит внутрь.',
      recap: ['ls показывает файлы текущего каталога.', 'mkdir lesson создаёт папку lesson.', 'cd lesson переходит в эту папку.'],
      steps: [
        step('Посмотрите содержимое текущего каталога: ls.', ['ls'], function (s, cmd) { return cmd === 'ls' || cmd === 'ls -l'; }),
        step('Создайте каталог lesson.', ['mkdir lesson'], function (s) { return isDir('/root/lesson'); }),
        step('Перейдите в каталог lesson.', ['cd lesson'], function (s) { return s.cwd === '/root/lesson'; })
      ]
    },
    {
      id: 'files',
      title: 'Файлы',
      skill: 'Создать и прочитать',
      goal: 'Файл можно создать текстом и сразу прочитать. echo пишет строку, cat показывает содержимое, cp делает копию.',
      recap: ['echo "текст" > файл создаёт файл.', 'cat файл читает файл.', 'cp делает копию с новым именем.'],
      steps: [
        step('Создайте файл note.txt со строкой hello.', ['Сначала можно вернуться в /root командой cd /root.', 'echo "hello" > note.txt'], function (s) {
          return /hello/.test(s.nodes[resolve('note.txt')] || s.nodes['/root/lesson/note.txt'] || s.nodes['/root/note.txt'] || '');
        }),
        step('Прочитайте файл note.txt.', ['cat note.txt'], function (s, cmd) { return /^cat\b/.test(cmd) && /note\.txt/.test(cmd); }),
        step('Скопируйте note.txt в copy.txt.', ['cp note.txt copy.txt'], function (s) {
          return exists(resolve('copy.txt')) || exists('/root/copy.txt') || exists('/root/lesson/copy.txt');
        })
      ]
    },
    {
      id: 'move',
      title: 'Перенос и удаление',
      skill: 'Навести порядок',
      goal: 'mv переименовывает или переносит файл. rm удаляет файл. После удаления файла уже нет.',
      recap: ['mv старое новое переименовывает файл.', 'rm файл удаляет файл.', 'ls помогает проверить результат.'],
      steps: [
        step('Переименуйте copy.txt в old.txt.', ['mv copy.txt old.txt'], function (s) {
          return (exists('/root/old.txt') || exists('/root/lesson/old.txt')) && !exists('/root/copy.txt') && !exists('/root/lesson/copy.txt');
        }),
        step('Удалите old.txt.', ['rm old.txt'], function (s) {
          return !exists('/root/old.txt') && !exists('/root/lesson/old.txt');
        }),
        step('Проверьте список файлов командой ls.', ['ls'], function (s, cmd) { return cmd === 'ls' || cmd === 'ls -l'; })
      ]
    },
    {
      id: 'rights',
      title: 'Права',
      skill: 'Кто может читать',
      goal: 'У каждого файла есть права. ls -l показывает их, chmod меняет. Число 644 значит: владелец читает и пишет, остальные только читают.',
      recap: ['ls -l показывает права.', 'chmod 644 файл ставит обычные права текстового файла.', 'chmod 600 закрывает файл от остальных.'],
      steps: [
        step('Посмотрите права файлов: ls -l.', ['ls -l'], function (s, cmd) { return cmd === 'ls -l'; }),
        step('Поставьте файлу note.txt права 644.', ['chmod 644 note.txt'], function (s) {
          return s.modes['/root/note.txt'] === '644' || s.modes['/root/lesson/note.txt'] === '644';
        }),
        step('Закройте note.txt правами 600.', ['chmod 600 note.txt'], function (s) {
          return s.modes['/root/note.txt'] === '600' || s.modes['/root/lesson/note.txt'] === '600';
        })
      ]
    },
    {
      id: 'users',
      title: 'Пользователь',
      skill: 'Завести учётку',
      goal: 'Нового пользователя создают командой useradd, пароль задают через passwd, сведения смотрят командой id.',
      recap: ['useradd student создаёт пользователя.', 'passwd student задаёт пароль.', 'id student показывает номер и группы.'],
      steps: [
        step('Создайте пользователя student.', ['useradd student'], function (s) { return !!s.users.student; }),
        step('Задайте пароль пользователю student.', ['passwd student'], function (s) { return s.users.student && s.users.student.password; }),
        step('Посмотрите сведения о student.', ['id student'], function (s, cmd) { return cmd === 'id student' && !!s.users.student; })
      ]
    },
    {
      id: 'owner',
      title: 'Владелец',
      skill: 'Чей файл',
      goal: 'У файла есть владелец. chown меняет владельца. Сначала пользователь уже должен существовать.',
      recap: ['chown student файл делает владельцем student.', 'ls -l показывает владельца рядом с правами.'],
      steps: [
        step('Сделайте владельцем note.txt пользователя student.', ['chown student note.txt'], function (s) {
          return s.owners['/root/note.txt'] === 'student' || s.owners['/root/lesson/note.txt'] === 'student';
        }),
        step('Проверьте владельца командой ls -l.', ['ls -l'], function (s, cmd) { return cmd === 'ls -l'; })
      ]
    },
    {
      id: 'proc',
      title: 'Процессы и службы',
      skill: 'Что запущено',
      goal: 'ps показывает процессы. systemctl status показывает, запущена ли служба. Это первые команды диагностики.',
      recap: ['ps aux показывает процессы.', 'systemctl status sshd показывает службу SSH.', 'Служба active значит, что она работает.'],
      steps: [
        step('Посмотрите процессы: ps aux.', ['ps aux'], function (s, cmd) { return cmd === 'ps' || cmd === 'ps aux'; }),
        step('Посмотрите службу SSH: systemctl status sshd.', ['systemctl status sshd'], function (s, cmd) { return cmd.indexOf('systemctl status sshd') === 0; }),
        step('Найдите процесс sshd через конвейер.', ['ps aux | grep sshd'], function (s, cmd) { return /ps\b/.test(cmd) && /\|/.test(cmd) && /grep\b/.test(cmd) && /sshd/.test(cmd); })
      ]
    },
    {
      id: 'redir',
      title: 'Запись и поиск',
      skill: 'Перенаправление',
      goal: 'Один знак > перезаписывает файл, два знака >> дописывают строку. grep ищет текст внутри файла.',
      recap: ['> создаёт файл заново.', '>> дописывает строку в конец.', 'grep слово файл ищет строку.'],
      steps: [
        step('Запишите в файл list.txt строку one.', ['echo "one" > list.txt'], function (s) {
          return /one/.test(s.nodes['/root/list.txt'] || s.nodes['/root/lesson/list.txt'] || '');
        }),
        step('Допишите в list.txt строку two.', ['echo "two" >> list.txt'], function (s) {
          const t = s.nodes['/root/list.txt'] || s.nodes['/root/lesson/list.txt'] || '';
          return /one/.test(t) && /two/.test(t);
        }),
        step('Найдите строку two в list.txt.', ['grep two list.txt'], function (s, cmd) { return /^grep\b/.test(cmd) && /two/.test(cmd); }),
        step('Отфильтруйте список файлов конвейером: ls | grep list.', ['ls | grep list'], function (s, cmd) { return /^ls\b/.test(cmd) && /\|/.test(cmd) && /grep\b/.test(cmd); })
      ]
    },
    {
      id: 'find',
      title: 'Поиск файлов',
      skill: 'Найти файл',
      goal: 'find ищет файлы по имени. Это удобно, когда файл лежит не в текущей папке.',
      recap: ['find /root -name note.txt ищет файл по имени.', 'Поиск можно запускать из любого каталога.'],
      steps: [
        step('Найдите файл note.txt внутри /root.', ['find /root -name note.txt'], function (s, cmd) { return /^find\b/.test(cmd) && /note\.txt/.test(cmd); }),
        step('Найдите файл list.txt внутри /root.', ['find /root -name list.txt'], function (s, cmd) { return /^find\b/.test(cmd) && /list\.txt/.test(cmd); })
      ]
    },
    {
      id: 'net',
      title: 'Сеть',
      skill: 'Адрес и проверка',
      goal: 'ip addr показывает адреса. ping проверяет, отвечает ли другой узел. Сначала смотрят адрес, потом проверяют связь.',
      recap: ['ip addr показывает интерфейсы и адреса.', 'ping 10.0.0.1 проверяет доступность шлюза.'],
      steps: [
        step('Посмотрите адреса: ip addr.', ['ip addr'], function (s, cmd) { return /^ip\b/.test(cmd); }),
        step('Проверьте шлюз: ping 10.0.0.1.', ['ping 10.0.0.1'], function (s, cmd) { return /^ping\b/.test(cmd) && /10\.0\.0\.1/.test(cmd); }),
        step('Посмотрите открытые порты: ss -tuln.', ['ss -tuln'], function (s, cmd) { return /^ss\b/.test(cmd); })
      ]
    },
    {
      id: 'ssh',
      title: 'Служба SSH',
      skill: 'Порт и перезапуск',
      goal: 'Настройки SSH лежат в файле. Сначала дописывают новый порт, потом перезапускают службу, иначе старый порт останется.',
      recap: ['Порт пишут строкой Port 2222 в sshd_config.', 'После правки службу перезапускают.', 'status показывает, что служба снова работает.'],
      steps: [
        step('Допишите Port 2222 в /etc/openssh/sshd_config.', ['echo "Port 2222" >> /etc/openssh/sshd_config'], function (s) {
          return /Port 2222/.test(s.nodes['/etc/openssh/sshd_config'] || '');
        }),
        step('Перезапустите службу SSH.', ['systemctl restart sshd'], function (s) { return s.sshRestarted && s.sshPort === '2222'; }),
        step('Проверьте службу: systemctl status sshd.', ['systemctl status sshd'], function (s, cmd) { return cmd.indexOf('systemctl status sshd') === 0 && s.sshPort === '2222'; })
      ]
    },
    {
      id: 'time',
      title: 'Время',
      skill: 'Часовой пояс',
      goal: 'Часовой пояс задают один раз и сразу проверяют. timedatectl без аргументов показывает текущие настройки.',
      recap: ['timedatectl set-timezone Europe/Moscow ставит пояс.', 'timedatectl показывает текущий пояс.'],
      steps: [
        step('Поставьте часовой пояс Europe/Moscow.', ['timedatectl set-timezone Europe/Moscow'], function (s) { return s.timezone === 'Europe/Moscow'; }),
        step('Проверьте пояс командой timedatectl.', ['timedatectl'], function (s, cmd) { return cmd === 'timedatectl' && s.timezone === 'Europe/Moscow'; })
      ]
    },
    {
      id: 'script',
      title: 'Первый скрипт',
      skill: 'Собрать команды',
      goal: 'Скрипт — это файл с командами. Его делают исполняемым и запускают. Так несколько шагов собираются в один навык.',
      recap: ['Скрипт начинается со строки #!/bin/bash.', 'chmod +x делает файл запускаемым.', './hello.sh запускает скрипт из текущего каталога.'],
      steps: [
        step('Создайте файл hello.sh со строкой echo hello.', ['echo "echo hello" > hello.sh'], function (s) {
          return /echo hello/.test(s.nodes['/root/hello.sh'] || s.nodes['/root/lesson/hello.sh'] || '');
        }),
        step('Сделайте hello.sh исполняемым.', ['chmod +x hello.sh'], function (s) {
          return s.modes['/root/hello.sh'] === '755' || s.modes['/root/lesson/hello.sh'] === '755';
        }),
        step('Запустите скрипт: ./hello.sh.', ['./hello.sh'], function (s, cmd) { return cmd === './hello.sh' || cmd === 'bash hello.sh'; })
      ]
    }
  ];

  const icons = {
    look: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="6"/><path d="M16 16l5 5"/></svg>',
    name: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h10l6 5-6 5H4z"/><circle cx="8" cy="12" r="1.2" fill="currentColor"/></svg>',
    dirs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h7l2 2h9v10H3z"/></svg>',
    files: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/></svg>',
    move: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 12h12"/><path d="M12 8l4 4-4 4"/><path d="M20 6v12"/></svg>',
    rights: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    owner: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="9" r="3"/><path d="M4 19c1-3 3-4.5 5-4.5"/><path d="M14 8h6M17 5v6"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="3"/><path d="M5 19c1.5-3 4-4.5 7-4.5S17.5 16 19 19"/></svg>',
    proc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 14h3l2-6 3 10 2-4h6"/></svg>',
    redir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 7h10l4 5-4 5H5z"/></svg>',
    find: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="6"/><path d="M20 20l-3.5-3.5"/></svg>',
    net: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
    ssh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="8" cy="12" r="3"/><path d="M11 12h9v3M16 12v3"/></svg>',
    time: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/><path d="M12 8v5l3 2"/></svg>',
    script: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 8l-4 4 4 4"/><path d="M16 8l4 4-4 4"/></svg>'
  };

  function promptText() {
    const short = state.cwd === '/root' ? '~' : base(state.cwd);
    return 'root@' + state.hostname + ':' + short + '#';
  }

  function run(raw) {
    const cmd = normalize(raw);
    if (!cmd) return '';
    if (cmd.indexOf('|') !== -1) {
      const parts = cmd.split('|').map(function (part) { return part.trim(); }).filter(Boolean);
      if (parts.length < 2) return 'конвейер: нужна команда слева и справа';
      let out = run(parts[0]);
      for (let i = 1; i < parts.length; i++) {
        const next = parts[i];
        if (next.indexOf('grep ') === 0) {
          const word = unquote(next.slice(5).split(' ')[0]);
          out = String(out || '').split('\n').filter(function (line) { return line.indexOf(word) !== -1; }).join('\n');
        } else {
          return next.split(' ')[0] + ': после | в тренажёре поддерживается grep';
        }
      }
      return out;
    }
    if (cmd === 'help') {
      return 'pwd, ls, cd, mkdir, cat, echo, cp, mv, rm, chmod, chown, whoami, hostname, hostnamectl, useradd, passwd, id, ps, grep, find, ip, ping, ss, systemctl, timedatectl, clear';
    }
    if (cmd === 'clear') return '';
    if (cmd === 'pwd') return state.cwd;
    if (cmd === 'whoami') return 'root';
    if (cmd === 'hostname') return state.hostname;
    if (cmd === 'hostnamectl' || cmd === 'hostnamectl status') return ' Static hostname: ' + state.hostname;
    if (cmd.indexOf('hostnamectl set-hostname ') === 0) {
      state.hostname = cmd.slice('hostnamectl set-hostname '.length);
      state.nodes['/etc/hostname'] = state.hostname + '\n';
      return '';
    }
    if (cmd === 'ls' || cmd === 'ls -l') {
      const names = listDir(state.cwd);
      if (!names.length) return '';
      if (cmd === 'ls') return names.join('  ');
      return names.map(function (name) {
        const path = resolve(name);
        const mode = state.modes[path] || (isDir(path) ? '755' : '644');
        const owner = state.owners[path] || 'root';
        return (isDir(path) ? 'd' : '-') + mode + '  ' + owner + '  ' + name;
      }).join('\n');
    }
    if (cmd.indexOf('cd') === 0) {
      const target = cmd === 'cd' ? '/root' : resolve(cmd.slice(3));
      if (!isDir(target)) return 'cd: нет такого каталога';
      state.cwd = target;
      return '';
    }
    if (cmd.indexOf('mkdir ') === 0) {
      const path = resolve(cmd.slice(6));
      if (!isDir(parent(path))) return 'mkdir: нет родительского каталога';
      state.nodes[path] = 'dir';
      state.modes[path] = '755';
      state.owners[path] = 'root';
      return '';
    }
    if (cmd.indexOf('cat ') === 0) {
      const path = resolve(cmd.slice(4));
      if (!exists(path) || isDir(path)) return 'cat: ' + cmd.slice(4) + ': Нет такого файла';
      return String(state.nodes[path] || '').replace(/\n$/, '');
    }
    const redir = cmd.match(/^echo\s+(.+?)\s+(>>?)\s+(\S+)$/);
    if (redir) {
      const path = resolve(redir[3]);
      const text = unquote(redir[1]) + '\n';
      ensureDir(parent(path));
      state.nodes[path] = redir[2] === '>' ? text : (state.nodes[path] || '') + text;
      if (!state.modes[path]) state.modes[path] = '644';
      if (!state.owners[path]) state.owners[path] = 'root';
      if (path === '/etc/hostname') state.hostname = unquote(redir[1]);
      if (path === '/etc/sysconfig/network' && /HOSTNAME=/.test(text)) {
        state.hostname = text.replace(/HOSTNAME=/, '').trim() || state.hostname;
      }
      if (path === '/etc/openssh/sshd_config') {
        const port = (state.nodes[path].match(/Port (\d+)/) || [])[1];
        if (port) state.sshPort = port;
      }
      return '';
    }
    const cp = cmd.match(/^cp\s+(\S+)\s+(\S+)$/);
    if (cp) {
      const from = resolve(cp[1]);
      const to = resolve(cp[2]);
      if (!exists(from) || isDir(from)) return 'cp: нет такого файла';
      state.nodes[to] = state.nodes[from];
      state.modes[to] = state.modes[from] || '644';
      state.owners[to] = state.owners[from] || 'root';
      return '';
    }
    const mv = cmd.match(/^mv\s+(\S+)\s+(\S+)$/);
    if (mv) {
      const from = resolve(mv[1]);
      const to = resolve(mv[2]);
      if (!exists(from)) return 'mv: нет такого файла';
      state.nodes[to] = state.nodes[from];
      state.modes[to] = state.modes[from];
      state.owners[to] = state.owners[from];
      delete state.nodes[from];
      delete state.modes[from];
      delete state.owners[from];
      return '';
    }
    if (cmd.indexOf('rm ') === 0) {
      const path = resolve(cmd.replace(/^rm\s+(-r\s+)?/, ''));
      if (!exists(path)) return 'rm: нет такого файла';
      delete state.nodes[path];
      delete state.modes[path];
      delete state.owners[path];
      return '';
    }
    const chmod = cmd.match(/^chmod\s+(\S+)\s+(\S+)$/);
    if (chmod) {
      const path = resolve(chmod[2]);
      if (!exists(path)) return 'chmod: нет такого файла';
      state.modes[path] = chmod[1] === '+x' ? '755' : chmod[1];
      return '';
    }
    const chown = cmd.match(/^chown\s+(\S+)\s+(\S+)$/);
    if (chown) {
      const path = resolve(chown[2]);
      if (!exists(path)) return 'chown: нет такого файла';
      if (!state.users[chown[1]]) return 'chown: пользователь не найден';
      state.owners[path] = chown[1];
      return '';
    }
    const ua = cmd.match(/^useradd\s+(\S+)/);
    if (ua) {
      state.users[ua[1]] = { uid: 1001, password: false };
      state.nodes['/etc/passwd'] += ua[1] + ':x:1001:1001::/home/' + ua[1] + ':/bin/bash\n';
      return '';
    }
    if (cmd.indexOf('passwd ') === 0) {
      const name = cmd.split(' ')[1];
      if (!state.users[name]) return 'passwd: пользователь не найден';
      state.users[name].password = true;
      return 'пароль обновлён';
    }
    if (cmd.indexOf('id ') === 0) {
      const name = cmd.slice(3);
      if (!state.users[name]) return 'id: пользователь не найден';
      return 'uid=' + state.users[name].uid + '(' + name + ') gid=' + state.users[name].uid + '(' + name + ')';
    }
    if (cmd === 'ps' || cmd === 'ps aux') return 'USER  PID  COMMAND\nroot     1  systemd\nroot   220  sshd';
    if (cmd.indexOf('systemctl status sshd') === 0) {
      return 'sshd.service - OpenSSH\n   Active: active (running)\n   Port: ' + state.sshPort;
    }
    if (cmd.indexOf('systemctl restart sshd') === 0) {
      const port = ((state.nodes['/etc/openssh/sshd_config'] || '').match(/Port (\d+)/) || [])[1] || '22';
      state.sshPort = port;
      state.sshRestarted = true;
      return 'sshd перезапущен';
    }
    if (cmd.indexOf('grep ') === 0) {
      const parts = cmd.split(' ');
      const word = parts[1];
      const path = resolve(parts[2] || '');
      const text = state.nodes[path] || '';
      return text.split('\n').filter(function (line) { return line.indexOf(word) !== -1; }).join('\n');
    }
    if (cmd.indexOf('find ') === 0) {
      const name = (cmd.match(/-name\s+(\S+)/) || [])[1];
      if (!name) return '';
      return Object.keys(state.nodes).filter(function (path) { return base(path) === name; }).join('\n');
    }
    if (/^ip\b/.test(cmd)) return '1: lo: inet 127.0.0.1/8\n2: ens3: inet ' + state.address;
    if (/^ping\b/.test(cmd)) return 'PING ' + cmd.split(' ').pop() + ': 2 packets transmitted, 2 received';
    if (/^ss\b/.test(cmd)) return 'Netid State  Local Address:Port\ntcp   LISTEN 0.0.0.0:' + state.sshPort;
    if (cmd.indexOf('timedatectl set-timezone ') === 0) {
      state.timezone = cmd.slice('timedatectl set-timezone '.length);
      return '';
    }
    if (cmd === 'timedatectl') return 'Time zone: ' + state.timezone;
    if (cmd === './hello.sh' || cmd === 'bash hello.sh') return 'hello';
    return cmd.split(' ')[0] + ': команда не поддерживается в тренажёре. help — список.';
  }

  function complete(value) {
    const vocab = [
      'pwd', 'ls', 'ls -l', 'cd', 'mkdir', 'cat', 'echo', 'cp', 'mv', 'rm', 'chmod', 'chown', 'whoami',
      'hostname', 'hostnamectl', 'hostnamectl set-hostname', 'useradd', 'passwd', 'id', 'ps', 'ps aux',
      'grep', 'find', 'ip', 'ip addr', 'ping', 'ss', 'ss -tuln', 'systemctl', 'systemctl status sshd', 'systemctl restart sshd',
      'timedatectl', 'timedatectl set-timezone', 'clear', 'help', 'linux-box', 'note.txt', 'list.txt', 'hello.sh'
    ];
    const raw = String(value || '');
    const match = raw.match(/^(.*?)(\S*)$/);
    const head = match ? match[1] : '';
    const tail = match ? match[2] : raw;
    if (!tail) return null;
    const hits = vocab.filter(function (item) { return item.indexOf(tail) === 0 && item !== tail; });
    if (!hits.length) return null;
    if (hits.length === 1) return head + hits[0];
    return { value: raw, list: hits };
  }

  window.TrainerApp = {
    id: 'bash-v4',
    tasks: tasks,
    icons: icons,
    cheatSheet: [
      'pwd && whoami && hostname',
      'hostnamectl set-hostname linux-box',
      'mkdir lesson && cd lesson',
      'echo "hello" > note.txt && cat note.txt',
      'cp note.txt copy.txt && mv copy.txt old.txt && rm old.txt',
      'ls -l && chmod 644 note.txt',
      'useradd student && passwd student && id student',
      'chown student note.txt && ls -l',
      'ps aux && systemctl status sshd && ps aux | grep sshd',
      'echo "one" > list.txt && echo "two" >> list.txt && grep two list.txt && ls | grep list',
      'find /root -name note.txt',
      'ip addr && ping 10.0.0.1 && ss -tuln',
      'echo "Port 2222" >> /etc/openssh/sshd_config && systemctl restart sshd',
      'timedatectl set-timezone Europe/Moscow',
      'chmod +x hello.sh && ./hello.sh'
    ],
    scene: function () {
      return '<svg viewBox="0 0 320 118" role="img" aria-label="Учебный компьютер">' +
        '<rect x="78" y="16" width="164" height="72" rx="16" fill="var(--scene-bg)" stroke="var(--accent)" stroke-width="3"/>' +
        '<rect x="92" y="28" width="136" height="40" rx="8" fill="var(--surface)"/>' +
        '<circle cx="112" cy="48" r="5" fill="var(--accent)"/>' +
        '<circle cx="160" cy="48" r="5" fill="#93c5fd"/>' +
        '<circle cx="208" cy="48" r="5" fill="var(--accent)"/>' +
        '<rect x="146" y="88" width="28" height="10" rx="4" fill="var(--accent)"/>' +
        '<text x="160" y="112" text-anchor="middle" font-size="11" fill="var(--accent)">' + state.hostname + '</text>' +
        '</svg>';
    },
    facts: function (task) {
      if (task.id === 'look' || task.id === 'name') {
        return [
          { label: 'Имя', value: state.hostname, done: state.hostname === 'linux-box' },
          { label: 'Каталог', value: state.cwd },
          { label: 'Файл имени', value: (state.nodes['/etc/hostname'] || '').trim() }
        ];
      }
      if (task.id === 'dirs' || task.id === 'files' || task.id === 'move' || task.id === 'rights' || task.id === 'owner') {
        const note = exists('/root/note.txt') ? '/root/note.txt' : (exists('/root/lesson/note.txt') ? '/root/lesson/note.txt' : '');
        return [
          { label: 'Каталог', value: state.cwd },
          { label: 'lesson', value: isDir('/root/lesson') ? 'есть' : 'нет', done: isDir('/root/lesson') },
          { label: 'note.txt', value: note ? 'есть' : 'нет', done: !!note },
          { label: 'Владелец', value: note ? (state.owners[note] || 'root') : 'нет', done: note && state.owners[note] === 'student' }
        ];
      }
      if (task.id === 'users') {
        return [
          { label: 'student', value: state.users.student ? 'создан' : 'нет', done: !!state.users.student },
          { label: 'Пароль', value: state.users.student && state.users.student.password ? 'задан' : 'нет', done: !!(state.users.student && state.users.student.password) }
        ];
      }
      if (task.id === 'ssh') {
        return [
          { label: 'Порт', value: state.sshPort, done: state.sshPort === '2222' },
          { label: 'Служба', value: state.sshRestarted ? 'перезапущена' : 'ждёт', done: state.sshRestarted }
        ];
      }
      if (task.id === 'time') {
        return [{ label: 'Пояс', value: state.timezone, done: state.timezone === 'Europe/Moscow' }];
      }
      return [
        { label: 'Имя', value: state.hostname },
        { label: 'Каталог', value: state.cwd }
      ];
    },
    place: function () { return 'Учебный компьютер'; },
    prompt: promptText,
    intro: function () {
      return 'Это учебный компьютер. Читайте короткое задание и вводите одну команду. Tab дополняет команду, help показывает список.';
    },
    enter: function () {},
    run: run,
    complete: complete,
    snapshot: function () { return JSON.parse(JSON.stringify(state)); },
    restore: function (data) {
      if (data && data.nodes) {
        state = data;
        if (!state.owners) state.owners = {};
        if (!state.modes) state.modes = {};
        if (!state.users) state.users = { root: { uid: 0, password: true } };
      }
    },
    stepOk: function (taskIndex, stepIndex, raw) {
      return tasks[taskIndex].steps[stepIndex].check(state, normalize(raw));
    },
    reset: function (task) {
      if (!task || task.id === 'look') {
        state = fresh();
        return;
      }
      if (task.id === 'name') {
        state.hostname = 'localhost';
        state.nodes['/etc/hostname'] = 'localhost\n';
        state.nodes['/etc/sysconfig/network'] = 'HOSTNAME=localhost\n';
      }
      if (task.id === 'dirs') {
        state.cwd = '/root';
      }
      if (task.id === 'files') {
        ['/root/note.txt', '/root/lesson/note.txt', '/root/copy.txt', '/root/lesson/copy.txt'].forEach(function (path) {
          delete state.nodes[path];
          delete state.modes[path];
          delete state.owners[path];
        });
      }
      if (task.id === 'move') {
        if (!exists('/root/copy.txt') && !exists('/root/lesson/copy.txt')) {
          const note = exists('/root/note.txt') ? '/root/note.txt' : (exists('/root/lesson/note.txt') ? '/root/lesson/note.txt' : '');
          if (note) {
            const copy = note.replace(/note\.txt$/, 'copy.txt');
            state.nodes[copy] = state.nodes[note];
            state.modes[copy] = state.modes[note] || '644';
            state.owners[copy] = state.owners[note] || 'root';
          }
        }
        ['/root/old.txt', '/root/lesson/old.txt'].forEach(function (path) {
          delete state.nodes[path];
          delete state.modes[path];
          delete state.owners[path];
        });
      }
      if (task.id === 'rights') {
        if (exists('/root/note.txt')) state.modes['/root/note.txt'] = '644';
        if (exists('/root/lesson/note.txt')) state.modes['/root/lesson/note.txt'] = '644';
      }
      if (task.id === 'users') {
        delete state.users.student;
        state.nodes['/etc/passwd'] = 'root:x:0:0:root:/root:/bin/bash\n';
        if (exists('/root/note.txt')) state.owners['/root/note.txt'] = 'root';
        if (exists('/root/lesson/note.txt')) state.owners['/root/lesson/note.txt'] = 'root';
      }
      if (task.id === 'owner') {
        if (exists('/root/note.txt')) state.owners['/root/note.txt'] = 'root';
        if (exists('/root/lesson/note.txt')) state.owners['/root/lesson/note.txt'] = 'root';
      }
      if (task.id === 'redir') {
        ['/root/list.txt', '/root/lesson/list.txt'].forEach(function (path) {
          delete state.nodes[path];
          delete state.modes[path];
          delete state.owners[path];
        });
      }
      if (task.id === 'ssh') {
        state.nodes['/etc/openssh/sshd_config'] = 'Port 22\n';
        state.sshPort = '22';
        state.sshRestarted = false;
      }
      if (task.id === 'time') state.timezone = 'UTC';
      if (task.id === 'script') {
        ['/root/hello.sh', '/root/lesson/hello.sh'].forEach(function (path) {
          delete state.nodes[path];
          delete state.modes[path];
          delete state.owners[path];
        });
      }
    }
  };
})();
