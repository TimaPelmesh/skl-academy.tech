// Scene setup
let scene, camera, renderer;
let controls;
let pcCase;
let raycaster, mouse;
let hoveredObject = null;
let selectedObject = null;
let fanBlades = []; // Массив для всех лопастей вентиляторов

// Component information
const componentInfo = {
    motherboard: {
        name: "Материнская плата",
        html: "<p>Зелёная плата, на которой всё сходится. Сокет под процессор, слоты памяти, разъём видеокарты PCIe x16 и площадка M.2 под SSD.</p><p>Кнопка на корпусе только замыкает два контакта. Дальше плата будит блок питания, кормит процессор через VRM и запускает прошивку UEFI. Нет памяти или она не дожата — картинки не будет, загорится индикатор DRAM.</p><p>Формат ATX — обычная башня. microATX короче, Mini-ITX совсем маленькая: процессор может быть тот же, мест под диски и карты меньше.</p>"
    },
    cpu: {
        name: "Процессор (CPU)",
        html: "<p>Считает команды программ. Несколько ядер работают параллельно, частота в гигагерцах — сколько тактов в секунду, но разные архитектуры на одной частоте не равны по скорости.</p><p>Рядом с ядрами маленький быстрый кэш. Если данных там нет, процессор ждёт оперативную память. Поэтому «мало RAM» и «слабый процессор» на глаз похожи.</p><p>У многих чипов есть своя графика: монитор тогда в материнскую плату. Если встроенной графики нет и видеокарта не вставлена, вентиляторы крутятся, а сигнала нет.</p>"
    },
    cpuCooler: {
        name: "Кулер процессора",
        html: "<p>Кристалл греется на десятки и сотни ватт. Кулер забирает это тепло в рёбра и сдувает его в корпус. Между крышкой процессора и подошвой — тонкий слой термопасты, не горошина.</p><p>Башня на рисунке — обычный выбор. Смотрите высоту: в корпус чаще влезает до 155–160 мм. Жидкостная система уносит тепло к радиатору на стенке, когда башня не помещается.</p><p>Вентилятор башни должен дуть к задней стенке, туда же, куда выдувает корпусный вентилятор.</p>"
    },
    ram: {
        name: "Оперативная память (RAM)",
        html: "<p>Сюда попадают открытые программы. Питание пропало — содержимое пропало. Диск хранит файлы дольше, но процессор читает память в разы быстрее.</p><p>Две планки в парных слотах (обычно второй и четвёртый) работают в два канала и быстрее одной планки того же объёма. DDR4 и DDR5 не взаимозаменяемы, дожимать чужую планку нельзя.</p><p>Для учёбы и игр хватает 16 ГБ. Если памяти мало, система прячет куски на диск и окна начинают ждать.</p>"
    },
    gpu: {
        name: "Видеокарта (GPU)",
        html: "<p>Красит кадр: тысячи простых ядер считают пиксели параллельно. Своя память, VRAM, к оперативной не прибавляется. Кончилась — игра начинает таскать текстуры через шину, и кадры проваливаются.</p><p>Сидит в длинном слоте PCIe x16. Слот даёт около 75 Вт. Игровой карте нужен ещё кабель от блока питания в торец. Монитор в этом случае втыкают в саму карту, не в плату.</p>"
    },
    psu: {
        name: "Блок питания (PSU)",
        html: "<p>Из розетки приходит переменное напряжение около 220 В. На детали уходит постоянный ток, в основном 12 В. Плата рядом с процессором снижает его ещё раз.</p><p>Широкий 24-pin — питание платы. Разъём 4+4 сверху — процессору. 6+2 или 12VHPWR — видеокарте. Кабели от другого блока не подходят: распиновка не общая.</p><p>Офису хватает 450–550 Вт, игре с отдельной картой чаще 650–750. Ватты — запас, они не делают компьютер быстрее.</p>"
    },
    ssd: {
        name: "SSD накопитель",
        html: "<p>Флеш без движущихся частей. На нём обычно система и программы. M.2 — форма плашки на плате. SATA упирается примерно в 550 МБ/с, NVMe по PCIe делает несколько тысяч.</p><p>Включение и запуск программ зависят от мелких файлов, и здесь SSD обгоняет жёсткий диск в разы. Для единственной копии фото он не замена второму диску.</p>"
    },
    hdd: {
        name: "Жёсткий диск (HDD)",
        html: "<p>Внутри крутятся пластины, головка едет к нужному сектору. Поэтому мелкие файлы читаются медленно, а длинный фильм — ровнее, около 150–200 МБ/с.</p><p>Под систему его уже не ставят. Место — второй диск для видео и архива. Питание и данные идут отдельными SATA-кабелями. Удара во время работы боится: головка может задеть пластину.</p>"
    },
    fan: {
        name: "Корпусный вентилятор",
        html: "<p>Меняют воздух во всём корпусе, а не охлаждают одну деталь, как кулер процессора. Спереди воздух входит, сзади и сверху выходит. Если повернуть все вентиляторы внутрь, тепло крутится по кругу.</p><p>Обычный размер 120 или 140 мм. Корпусные сажают на CHA_FAN, кулер процессора — на CPU_FAN. Пустой разъём CPU_FAN многие платы считают отсутствием охлаждения и не стартуют.</p>"
    }
};

function init() {
    if (typeof THREE === 'undefined') {
        console.error('Three.js не загружен!');
        document.getElementById('loading').textContent = 'Ошибка загрузки';
        return;
    }

    const container = document.getElementById('canvas-container');
    const width = Math.max(container.clientWidth, 280);
    const height = Math.max(container.clientHeight, 220);

    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe4e4e4);
    scene.fog = new THREE.Fog(0xe4e4e4, 9, 18);

    // Camera
    camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(1.65, 1.28, 1.45);

    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    // Controls
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 0.8;
    controls.maxDistance = 5;
    controls.target.set(0.5, 1.0, 0);
    controls.maxPolarAngle = Math.PI * 0.85;
    controls.update();

    // Raycaster
    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();

    // Setup scene
    setupLighting();
    createRoom();
    createDesk();
    createMonitor();
    createKeyboardMouse();
    createPCCase();

    // Events
    window.addEventListener('resize', onWindowResize);
    if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(onWindowResize);
        ro.observe(container);
    }
    renderer.domElement.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('click', onMouseClick);
    renderer.domElement.addEventListener('touchend', onTouchEnd, { passive: true });
    document.querySelectorAll('.part-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
            selectComponent(btn.dataset.part);
        });
    });
    selectComponent('motherboard');

    // Hide loading
    setTimeout(() => {
        document.getElementById('loading').style.display = 'none';
    }, 800);

    // Start animation loop
    animate();
}

function setupLighting() {
    scene.add(new THREE.AmbientLight(0xffffff, 0.62));

    const key = new THREE.DirectionalLight(0xffffff, 1.25);
    key.position.set(2.4, 3.6, 2.2);
    key.castShadow = true;
    key.shadow.mapSize.width = 2048;
    key.shadow.mapSize.height = 2048;
    scene.add(key);

    const fill = new THREE.DirectionalLight(0xffffff, 0.5);
    fill.position.set(-2.4, 2.1, 1.4);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xffffff, 0.35);
    rim.position.set(0.4, 2.4, -2.6);
    scene.add(rim);

    const inside = new THREE.PointLight(0xffffff, 0.85, 1.6);
    inside.position.set(0.55, 1.15, 0.12);
    scene.add(inside);
}

function createRoom() {
    const roomWidth = 6;
    const roomHeight = 4;
    const roomDepth = 6;

    const floorGeo = new THREE.PlaneGeometry(roomWidth, roomDepth);
    const floorMat = new THREE.MeshStandardMaterial({ 
        color: 0xd8d8d8,
        roughness: 0.9,
        metalness: 0.02
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const gridHelper = new THREE.GridHelper(roomWidth, 12, 0x9a9a9a, 0xc4c4c4);
    gridHelper.position.y = 0.003;
    gridHelper.material.opacity = 0.4;
    gridHelper.material.transparent = true;
    scene.add(gridHelper);

    const wallMat = new THREE.MeshStandardMaterial({
        color: 0xefefef,
        roughness: 0.95
    });

    const backWall = new THREE.Mesh(
        new THREE.PlaneGeometry(roomWidth, roomHeight),
        wallMat
    );
    backWall.position.set(0, roomHeight / 2, -roomDepth / 2);
    scene.add(backWall);

    const leftWall = new THREE.Mesh(
        new THREE.PlaneGeometry(roomDepth, roomHeight),
        wallMat
    );
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-roomWidth / 2, roomHeight / 2, 0);
    scene.add(leftWall);

}

function createDesk() {
    const deskGroup = new THREE.Group();

    const deskWidth = 1.8;
    const deskDepth = 0.7;
    const deskHeight = 0.75;
    const topThickness = 0.035;

    const deskTopMat = new THREE.MeshStandardMaterial({
        color: 0xcfcfcf,
        roughness: 0.6,
        metalness: 0.2
    });

    const deskTop = new THREE.Mesh(
        new THREE.BoxGeometry(deskWidth, topThickness, deskDepth),
        deskTopMat
    );
    deskTop.position.y = deskHeight;
    deskTop.castShadow = true;
    deskTop.receiveShadow = true;
    deskGroup.add(deskTop);

    const legMat = new THREE.MeshStandardMaterial({
        color: 0x4a4a4a,
        roughness: 0.3,
        metalness: 0.8
    });

    const legPositions = [
        [-deskWidth / 2 + 0.08, 0, -deskDepth / 2 + 0.08],
        [deskWidth / 2 - 0.08, 0, -deskDepth / 2 + 0.08],
        [-deskWidth / 2 + 0.08, 0, deskDepth / 2 - 0.08],
        [deskWidth / 2 - 0.08, 0, deskDepth / 2 - 0.08]
    ];

    legPositions.forEach(pos => {
        const leg = new THREE.Mesh(
            new THREE.BoxGeometry(0.04, deskHeight, 0.04),
            legMat
        );
        leg.position.set(pos[0], deskHeight / 2, pos[2]);
        leg.castShadow = true;
        deskGroup.add(leg);
    });

    scene.add(deskGroup);
}

function createMonitor() {
    const monitorGroup = new THREE.Group();

    const baseMat = new THREE.MeshStandardMaterial({
        color: 0x0a0a12,
            roughness: 0.3,
            metalness: 0.7
    });

    const standBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.012, 0.15),
        baseMat
    );
    standBase.position.set(0, 0.776, -0.22);
    monitorGroup.add(standBase);

    const standNeck = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.18, 0.03),
        baseMat
    );
    standNeck.position.set(0, 0.872, -0.22);
    monitorGroup.add(standNeck);

    const frameMat = new THREE.MeshStandardMaterial({
        color: 0x050508,
            roughness: 0.4,
        metalness: 0.5
    });

    const monitorFrame = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.35, 0.025),
        frameMat
    );
    monitorFrame.position.set(0, 1.12, -0.25);
    monitorGroup.add(monitorFrame);

    const screenMat = new THREE.MeshStandardMaterial({
        color: 0x020204,
        roughness: 0.1,
        metalness: 0.3
    });

    const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.52, 0.32),
        screenMat
    );
    screen.position.set(0, 1.12, -0.237);
    monitorGroup.add(screen);

    monitorGroup.position.x = -0.35;
    scene.add(monitorGroup);
    }
    
function createKeyboardMouse() {
    const surface = 0.7675;
    const kb = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2c2c2c, roughness: 0.55, metalness: 0.25 });
    const keyMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.72, metalness: 0.05 });
    const baseH = 0.01;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.38, baseH, 0.14), bodyMat);
    base.position.y = baseH / 2;
    kb.add(base);

    const keyH = 0.007;
    const rows = [13, 13, 12, 10];
    rows.forEach(function (cols, row) {
        const keyW = 0.022;
        const keyD = 0.02;
        const gap = 0.0035;
        for (let col = 0; col < cols; col++) {
            const key = new THREE.Mesh(new THREE.BoxGeometry(keyW, keyH, keyD), keyMat);
            key.position.set(
                (col - (cols - 1) / 2) * (keyW + gap),
                baseH + keyH / 2 + 0.001,
                (row - 1.4) * (keyD + gap)
            );
            kb.add(key);
        }
    });
    const space = new THREE.Mesh(new THREE.BoxGeometry(0.11, keyH, 0.02), keyMat);
    space.position.set(0, baseH + keyH / 2 + 0.001, 2.15 * 0.0235);
    kb.add(space);

    kb.position.set(-0.32, surface + 0.003, 0.16);
    scene.add(kb);

    const mouseMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.4, metalness: 0.35 });
    const mouseH = 0.02;
    const mouseBody = new THREE.Mesh(new THREE.BoxGeometry(0.042, mouseH, 0.072), mouseMat);
    mouseBody.position.set(0.05, surface + mouseH / 2 + 0.003, 0.16);
    scene.add(mouseBody);
    const wheel = new THREE.Mesh(
        new THREE.BoxGeometry(0.006, 0.004, 0.012),
        new THREE.MeshStandardMaterial({ color: 0x4a4a4a, metalness: 0.6, roughness: 0.3 })
    );
    wheel.position.set(0.05, surface + mouseH + 0.004, 0.148);
    scene.add(wheel);
}

function createPCCase() {
    pcCase = new THREE.Group();

    const W = 0.22;
    const H = 0.46;
    const D = 0.42;
    const T = 0.012;

    const frameMat = new THREE.MeshStandardMaterial({
        color: 0x3a3a3a,
        roughness: 0.3,
        metalness: 0.85
    });

    const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.12,
        roughness: 0.05,
        metalness: 0,
        transmission: 0.92,
        thickness: 0.004
    });

    const darkMat = new THREE.MeshStandardMaterial({
        color: 0x2a2a2e,
        roughness: 0.55,
        metalness: 0.45
    });

    // Frame edges
    const frameEdge = new THREE.BoxGeometry(0.014, H, 0.014);
    
    const fl = new THREE.Mesh(frameEdge, frameMat);
    fl.position.set(-W/2, H/2, D/2);
    pcCase.add(fl);
    
    const fr = new THREE.Mesh(frameEdge, frameMat);
    fr.position.set(W/2, H/2, D/2);
    pcCase.add(fr);
    
    const bl = new THREE.Mesh(frameEdge, frameMat);
    bl.position.set(-W/2, H/2, -D/2);
    pcCase.add(bl);
    
    const br = new THREE.Mesh(frameEdge, frameMat);
    br.position.set(W/2, H/2, -D/2);
    pcCase.add(br);

    const topFront = new THREE.Mesh(new THREE.BoxGeometry(W, 0.014, 0.014), frameMat);
    topFront.position.set(0, H, D/2);
    pcCase.add(topFront);

    const topBack = new THREE.Mesh(new THREE.BoxGeometry(W, 0.014, 0.014), frameMat);
    topBack.position.set(0, H, -D/2);
    pcCase.add(topBack);

    const topLeft = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, D), frameMat);
    topLeft.position.set(-W/2, H, 0);
    pcCase.add(topLeft);

    const topRight = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, D), frameMat);
    topRight.position.set(W/2, H, 0);
    pcCase.add(topRight);

    const botFront = new THREE.Mesh(new THREE.BoxGeometry(W, 0.014, 0.014), frameMat);
    botFront.position.set(0, 0, D/2);
    pcCase.add(botFront);

    const sideGlass = new THREE.Mesh(
        new THREE.BoxGeometry(0.004, H * 0.9, D * 0.9),
        glassMat
    );
    sideGlass.position.set(W/2 + 0.006, H/2, 0);
    pcCase.add(sideGlass);

    const frontGlass = new THREE.Mesh(
        new THREE.BoxGeometry(W * 0.9, H * 0.72, 0.004),
        glassMat
    );
    frontGlass.position.set(0, H * 0.55, D/2 + 0.006);
    pcCase.add(frontGlass);

    const leftPanel = new THREE.Mesh(
        new THREE.BoxGeometry(T, H, D),
        frameMat
    );
    leftPanel.position.set(-W/2 - T/2, H/2, 0);
    pcCase.add(leftPanel);

    const backPanel = new THREE.Mesh(
        new THREE.BoxGeometry(W, H, T),
        darkMat
    );
    backPanel.position.set(0, H/2, -D/2 - T/2);
    pcCase.add(backPanel);

    const topPanel = new THREE.Mesh(
        new THREE.BoxGeometry(W, T, D),
        frameMat
    );
    topPanel.position.set(0, H + T/2, 0);
    pcCase.add(topPanel);

    const bottomPanel = new THREE.Mesh(
        new THREE.BoxGeometry(W, T, D),
        frameMat
    );
    bottomPanel.position.set(0, -T/2, 0);
    pcCase.add(bottomPanel);

    const frontIO = new THREE.Mesh(
        new THREE.BoxGeometry(W * 0.94, H * 0.18, T),
        darkMat
    );
    frontIO.position.set(0, H * 0.1, D/2);
    pcCase.add(frontIO);

    // Power button
    const powerBtn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.004, 16),
        new THREE.MeshStandardMaterial({
            color: 0x2a2a2a,
            emissive: 0x2a2a2a,
            emissiveIntensity: 0
        })
    );
    powerBtn.rotation.x = Math.PI / 2;
    powerBtn.position.set(0, H * 0.12, D/2 + 0.008);
    pcCase.add(powerBtn);

    // RGB strips
    const rgbMat = new THREE.MeshStandardMaterial({
        color: 0x2a2a2a,
        emissive: 0x2a2a2a,
        emissiveIntensity: 0
    });

    const bottomRgb = new THREE.Mesh(
        new THREE.BoxGeometry(W * 0.8, 0.006, D * 0.8),
        rgbMat
    );
    bottomRgb.position.set(0, 0.008, 0);
    pcCase.add(bottomRgb);

    const frontRgbL = new THREE.Mesh(
        new THREE.BoxGeometry(0.004, H * 0.45, 0.004),
        rgbMat
    );
    frontRgbL.position.set(-W/2 + 0.018, H * 0.6, D/2 - 0.01);
    pcCase.add(frontRgbL);

    const frontRgbR = new THREE.Mesh(
        new THREE.BoxGeometry(0.004, H * 0.45, 0.004),
        rgbMat
    );
    frontRgbR.position.set(W/2 - 0.018, H * 0.6, D/2 - 0.01);
    pcCase.add(frontRgbR);

    // Create components
    createMotherboard(W, H, D, T);
    createCPU(W, H, D);
    createRAM(W, H, D);
    createGPU(W, H, D);
    createPSU(W, H, D, T);
    createStorage(W, H, D);
    createFans(W, H, D, T);

    const footMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.85 });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.016, 10), footMat);
        foot.position.set(s[0] * (W / 2 - 0.025), -0.008, s[1] * (D / 2 - 0.04));
        pcCase.add(foot);
    });

    pcCase.position.set(0.55, 0.792, 0);
    pcCase.castShadow = true;
    scene.add(pcCase);
}

function createMotherboard(W, H, D, T) {
    const mbGroup = new THREE.Group();

    const mbW = W * 0.8;
    const mbH = H * 0.52;
    const mbT = 0.006;

    const pcbMat = new THREE.MeshStandardMaterial({
        color: 0x1a3a1a,
        roughness: 0.7,
        metalness: 0.1
    });
    const pcb = new THREE.Mesh(
        new THREE.BoxGeometry(mbW, mbH, mbT),
        pcbMat
    );
    mbGroup.add(pcb);

    const traceMat = new THREE.MeshStandardMaterial({
        color: 0x2d5d2d,
        emissive: 0x1a3d1a,
        emissiveIntensity: 0.15
    });
    for (let i = 0; i < 10; i++) {
        const trace = new THREE.Mesh(
            new THREE.BoxGeometry(0.0015, Math.random() * mbH * 0.3 + 0.02, 0.001),
            traceMat
        );
        trace.position.set(
            (Math.random() - 0.5) * mbW * 0.75,
            (Math.random() - 0.5) * mbH * 0.6,
            mbT/2 + 0.001
        );
        mbGroup.add(trace);
    }

    const socket = new THREE.Mesh(
        new THREE.BoxGeometry(0.042, 0.042, 0.005),
        new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: 0.5 })
    );
    socket.position.set(-mbW * 0.12, mbH * 0.2, mbT/2 + 0.003);
    mbGroup.add(socket);

    for (let i = 0; i < 4; i++) {
        const dimm = new THREE.Mesh(
            new THREE.BoxGeometry(0.004, 0.07, 0.005),
            new THREE.MeshStandardMaterial({ color: 0x252530 })
        );
        dimm.position.set(mbW * 0.22 + i * 0.009, mbH * 0.15, mbT/2 + 0.003);
        mbGroup.add(dimm);
    }

    for (let i = 0; i < 2; i++) {
        const pcie = new THREE.Mesh(
            new THREE.BoxGeometry(0.065, 0.008, 0.005),
            new THREE.MeshStandardMaterial({ color: 0x151520 })
        );
        pcie.position.set(0, -mbH * 0.15 - i * 0.04, mbT/2 + 0.003);
        mbGroup.add(pcie);
    }

    const chipset = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, 0.028, 0.01),
        new THREE.MeshStandardMaterial({ color: 0x404050, metalness: 0.7 })
    );
    chipset.position.set(mbW * 0.12, -mbH * 0.28, mbT/2 + 0.005);
    mbGroup.add(chipset);

    const ioShield = new THREE.Mesh(
        new THREE.BoxGeometry(mbW * 0.35, 0.028, 0.012),
        new THREE.MeshStandardMaterial({ color: 0x303040 })
        );
    ioShield.position.set(mbW * 0.18, mbH/2 - 0.02, mbT/2 + 0.006);
    mbGroup.add(ioShield);

    const power24 = new THREE.Mesh(
        new THREE.BoxGeometry(0.008, 0.035, 0.015),
        new THREE.MeshStandardMaterial({ color: 0x101015 })
    );
    power24.position.set(mbW/2 - 0.01, mbH * 0.1, mbT/2 + 0.008);
    mbGroup.add(power24);

    mbGroup.rotation.y = Math.PI / 2;
    mbGroup.position.set(W/2 - T - mbT/2 - 0.006, H * 0.58, 0);
    mbGroup.userData = { type: 'motherboard', name: 'motherboard' };
    pcCase.add(mbGroup);
}

function createCPU(W, H, D) {
    const cpuGroup = new THREE.Group();

    const cpuDie = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.032, 0.003),
        new THREE.MeshStandardMaterial({ color: 0x2a2a35, metalness: 0.8 })
    );
    cpuGroup.add(cpuDie);

    cpuGroup.rotation.y = Math.PI / 2;
    cpuGroup.position.set(W/2 - 0.03, H * 0.68, 0.02);
    cpuGroup.userData = { type: 'cpu', name: 'cpu' };
    pcCase.add(cpuGroup);

    createCPUCooler(W, H, D);
}

function createCPUCooler(W, H, D) {
    const coolerGroup = new THREE.Group();

    const base = new THREE.Mesh(
        new THREE.BoxGeometry(0.038, 0.038, 0.006),
        new THREE.MeshStandardMaterial({ color: 0x404050, metalness: 0.8 })
    );
    coolerGroup.add(base);

    const finMat = new THREE.MeshStandardMaterial({ color: 0x505060, metalness: 0.7 });
    for (let i = 0; i < 8; i++) {
        const fin = new THREE.Mesh(
            new THREE.BoxGeometry(0.034, 0.045, 0.0018),
            finMat
        );
        fin.position.set(0, 0.026, 0.005 + i * 0.0035);
        coolerGroup.add(fin);
    }

    const fanShroud = new THREE.Mesh(
        new THREE.BoxGeometry(0.038, 0.045, 0.01),
        new THREE.MeshStandardMaterial({ color: 0x252530, transparent: true, opacity: 0.7 })
    );
    fanShroud.position.set(0, 0.026, 0.045);
    coolerGroup.add(fanShroud);

    // Fan blades
    const bladeGroup = new THREE.Group();
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x353540 });
    for (let i = 0; i < 7; i++) {
        const blade = new THREE.Mesh(
            new THREE.BoxGeometry(0.014, 0.0025, 0.006),
            bladeMat
        );
        const angle = (i / 7) * Math.PI * 2;
        blade.rotation.z = angle;
        blade.position.x = Math.cos(angle) * 0.01;
        blade.position.y = Math.sin(angle) * 0.01 + 0.026;
        bladeGroup.add(blade);
    }
    bladeGroup.position.z = 0.045;
    coolerGroup.add(bladeGroup);

    // Add to animation array
    fanBlades.push({ group: bladeGroup, speed: 0.15 });

    const rgbRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.018, 0.0018, 8, 20),
        new THREE.MeshStandardMaterial({
            color: 0x2a2a2a,
            emissive: 0x2a2a2a,
            emissiveIntensity: 0
        })
    );
    rgbRing.position.set(0, 0.026, 0.052);
    coolerGroup.add(rgbRing);

    coolerGroup.rotation.y = Math.PI / 2;
    coolerGroup.position.set(W/2 - 0.045, H * 0.68, 0.02);
    coolerGroup.userData = { type: 'cpuCooler', name: 'cpuCooler' };
    pcCase.add(coolerGroup);
    }

function createRAM(W, H, D) {
    const ramGroup = new THREE.Group();

    // RAM sticks - уменьшенные размеры чтобы поместились на материнке
    for (let i = 0; i < 2; i++) {
        const stick = new THREE.Group();

        // PCB - вертикальная планка
        const pcb = new THREE.Mesh(
            new THREE.BoxGeometry(0.003, 0.028, 0.055),
            new THREE.MeshStandardMaterial({ color: 0x1a3a1a })
        );
        stick.add(pcb);

        // Heatspreader
        const heatspreader = new THREE.Mesh(
            new THREE.BoxGeometry(0.005, 0.032, 0.052),
            new THREE.MeshStandardMaterial({ color: 0x252530, metalness: 0.7 })
            );
        stick.add(heatspreader);

        // RGB strip on top
        const rgb = new THREE.Mesh(
            new THREE.BoxGeometry(0.001, 0.004, 0.048),
            new THREE.MeshStandardMaterial({
                color: 0x2a2a2a,
                emissive: 0x2a2a2a,
                emissiveIntensity: 0
            })
        );
        rgb.position.y = 0.016;
        stick.add(rgb);

        // Spacing between sticks
        stick.position.z = i * 0.008;
        ramGroup.add(stick);
    }

    // Поворот и позиция - рядом со слотами DIMM на материнке
    // Материнка на x ≈ 0.089, RAM должна быть чуть левее (внутрь корпуса)
    ramGroup.rotation.y = Math.PI / 2;
    ramGroup.position.set(W/2 - 0.038, H * 0.68, -0.035);
    ramGroup.userData = { type: 'ram', name: 'ram' };
    pcCase.add(ramGroup);
}

function createGPU(W, H, D) {
    const gpuGroup = new THREE.Group();

    const gpuLength = 0.18;
    const gpuHeight = 0.09;

    const pcb = new THREE.Mesh(
        new THREE.BoxGeometry(gpuLength, 0.003, gpuHeight),
        new THREE.MeshStandardMaterial({ color: 0x1a3a1a })
    );
    gpuGroup.add(pcb);

    const backplate = new THREE.Mesh(
        new THREE.BoxGeometry(gpuLength - 0.01, 0.0025, gpuHeight - 0.01),
        new THREE.MeshStandardMaterial({ color: 0x252530, metalness: 0.8 })
    );
    backplate.position.y = 0.003;
    gpuGroup.add(backplate);

    const shroud = new THREE.Mesh(
        new THREE.BoxGeometry(gpuLength - 0.015, 0.028, gpuHeight - 0.01),
        new THREE.MeshStandardMaterial({ color: 0x151520 })
        );
    shroud.position.y = -0.017;
    gpuGroup.add(shroud);

    // GPU Fans
    for (let i = 0; i < 2; i++) {
        const fanGroup = new THREE.Group();
        
        const housing = new THREE.Mesh(
            new THREE.CylinderGeometry(0.02, 0.02, 0.006, 18),
            new THREE.MeshStandardMaterial({ color: 0x252530 })
    );
        housing.rotation.x = Math.PI / 2;
        fanGroup.add(housing);

        const blades = new THREE.Group();
        for (let j = 0; j < 9; j++) {
            const blade = new THREE.Mesh(
                new THREE.BoxGeometry(0.016, 0.0018, 0.006),
                new THREE.MeshStandardMaterial({ color: 0x353540 })
        );
            const angle = (j / 9) * Math.PI * 2;
            blade.rotation.z = angle;
            blade.position.set(Math.cos(angle) * 0.011, Math.sin(angle) * 0.011, 0.002);
            blades.add(blade);
    }
        fanGroup.add(blades);
        fanGroup.position.set(-0.04 + i * 0.08, -0.032, 0);
        gpuGroup.add(fanGroup);
        
        // Add to animation array
        fanBlades.push({ group: blades, speed: 0.2 });
    }

    const rgbStrip = new THREE.Mesh(
        new THREE.BoxGeometry(gpuLength - 0.02, 0.0025, 0.003),
                new THREE.MeshStandardMaterial({
            color: 0x2a2a2a,
                    emissive: 0x2a2a2a,
            emissiveIntensity: 0
                })
            );
    rgbStrip.position.set(0, -0.033, gpuHeight/2 - 0.01);
    gpuGroup.add(rgbStrip);

    const pcie = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, 0.012, 0.008),
        new THREE.MeshStandardMaterial({ color: 0x8a7030 })
    );
    pcie.position.set(0.03, 0.008, gpuHeight/2 - 0.006);
    gpuGroup.add(pcie);

    gpuGroup.rotation.z = Math.PI / 2;
    gpuGroup.position.set(W/2 - 0.07, H * 0.38, 0.01);
    gpuGroup.userData = { type: 'gpu', name: 'gpu' };
    pcCase.add(gpuGroup);
}

function createPSU(W, H, D, T) {
    const psuGroup = new THREE.Group();

    const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.07, 0.15),
        new THREE.MeshStandardMaterial({ color: 0x151520, metalness: 0.6 })
    );
    psuGroup.add(body);

    const grill = new THREE.Mesh(
        new THREE.CircleGeometry(0.025, 20),
        new THREE.MeshStandardMaterial({ color: 0x08080c, side: THREE.DoubleSide })
    );
    grill.rotation.x = -Math.PI / 2;
    grill.position.y = 0.036;
    psuGroup.add(grill);

    for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.008 + i * 0.006, 0.001, 6, 16),
            new THREE.MeshStandardMaterial({ color: 0x303040 })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.037;
        psuGroup.add(ring);
    }

    psuGroup.position.set(0, T + 0.037, -D/2 + 0.085);
    psuGroup.userData = { type: 'psu', name: 'psu' };
    pcCase.add(psuGroup);
}

function createStorage(W, H, D) {
    const ssdGroup = new THREE.Group();
    const ssdBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.005, 0.075),
        new THREE.MeshStandardMaterial({ color: 0x252530, metalness: 0.7 })
    );
    ssdGroup.add(ssdBody);

    const ssdLabel = new THREE.Mesh(
        new THREE.BoxGeometry(0.038, 0.001, 0.05),
        new THREE.MeshStandardMaterial({ color: 0x151520 })
    );
    ssdLabel.position.y = 0.003;
    ssdGroup.add(ssdLabel);

    ssdGroup.position.set(-W/2 + 0.04, 0.08, D/2 - 0.06);
    ssdGroup.userData = { type: 'ssd', name: 'ssd' };
    pcCase.add(ssdGroup);

    const hddGroup = new THREE.Group();
    const hddBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.075, 0.018, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x303040, metalness: 0.6 })
    );
    hddGroup.add(hddBody);

    const hddLabel = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.001, 0.09),
        new THREE.MeshStandardMaterial({ color: 0x202030 })
    );
    hddLabel.position.y = 0.01;
    hddGroup.add(hddLabel);

    hddGroup.position.set(-W/2 + 0.05, 0.05, D/2 - 0.085);
    hddGroup.userData = { type: 'hdd', name: 'hdd' };
    pcCase.add(hddGroup);
}

function createFans(W, H, D, T) {
    createCaseFan(0, 0.13, D / 2 - 0.02, 0, 0, 0);
    createCaseFan(0, 0.25, D / 2 - 0.02, 0, 0, 0);
    createCaseFan(0, 0.37, D / 2 - 0.02, 0, 0, 0);
    createCaseFan(0, H * 0.62, -D / 2 + 0.02, 0, Math.PI, 0);
}

function createCaseFan(x, y, z, rx, ry, rz) {
    const fanGroup = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.4, metalness: 0.65 });
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x8a8a8a, roughness: 0.35, metalness: 0.45 });

    [[0, 0.048, 0.108, 0.01], [0, -0.048, 0.108, 0.01]].forEach(function (b) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(b[2], b[3], 0.012), frameMat);
        bar.position.set(b[0], b[1], 0);
        fanGroup.add(bar);
    });
    [[0.048, 0], [-0.048, 0]].forEach(function (p) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.086, 0.012), frameMat);
        bar.position.set(p[0], p[1], 0);
        fanGroup.add(bar);
    });

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.004, 8, 24), frameMat);
    ring.rotation.x = Math.PI / 2;
    fanGroup.add(ring);

    const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.01, 0.014, 12),
        new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: 0.7, roughness: 0.3 })
    );
    hub.rotation.x = Math.PI / 2;
    fanGroup.add(hub);

    const blades = new THREE.Group();
    for (let i = 0; i < 7; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.01, 0.003), bladeMat);
        const angle = (i / 7) * Math.PI * 2;
        blade.rotation.z = angle;
        blade.position.set(Math.cos(angle) * 0.02, Math.sin(angle) * 0.02, 0.005);
        blades.add(blade);
    }
    fanGroup.add(blades);
    fanBlades.push({ group: blades, speed: 0.07 });

    fanGroup.position.set(x, y, z);
    fanGroup.rotation.set(rx, ry, rz);
    fanGroup.userData = { type: 'fan', name: 'fan' };
    pcCase.add(fanGroup);
}

// Event handlers
function onWindowResize() {
    const container = document.getElementById('canvas-container');
    if (!container || !renderer || !camera) return;
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
}

function setMouse(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
}

function getComponentFromIntersect(intersects) {
    for (let i = 0; i < intersects.length; i++) {
        let obj = intersects[i].object;
        
        // Traverse up to find component with userData.name
        while (obj) {
            if (obj.userData && obj.userData.name && componentInfo[obj.userData.name]) {
                return obj;
            }
            obj = obj.parent;
        }
    }
    return null;
}

function onMouseMove(event) {
    setMouse(event.clientX, event.clientY);
    raycaster.setFromCamera(mouse, camera);
    
    // Check all objects in scene recursively
    const intersects = raycaster.intersectObjects(scene.children, true);

    if (hoveredObject && hoveredObject !== selectedObject) {
        setHighlight(hoveredObject, false);
        hoveredObject = null;
    }

    const component = getComponentFromIntersect(intersects);

    if (component) {
        hoveredObject = component;
        setHighlight(component, true);
        renderer.domElement.style.cursor = 'pointer';
    } else {
        renderer.domElement.style.cursor = 'grab';
        if (selectedObject) setHighlight(selectedObject, true);
    }
}

function setHighlight(object, active) {
    object.traverse((child) => {
        if (child.isMesh && child.material) {
            // Skip transparent materials (glass)
            if (child.material.transparent && child.material.opacity < 0.5) return;
            
            if (active) {
                if (child.userData.origEmissive === undefined) {
                    child.userData.origEmissive = child.material.emissive ? child.material.emissive.getHex() : 0;
                    child.userData.origIntensity = child.material.emissiveIntensity || 0;
                            }
                if (child.material.emissive) {
                        child.material.emissive.setHex(0xffffff);
                    child.material.emissiveIntensity = 0.22;
                }
                    } else {
                if (child.material.emissive && child.userData.origEmissive !== undefined) {
                    child.material.emissive.setHex(child.userData.origEmissive);
                    child.material.emissiveIntensity = child.userData.origIntensity;
                }
            }
        }
    });
}

function onMouseClick(event) {
    setMouse(event.clientX, event.clientY);
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(scene.children, true);
    const component = getComponentFromIntersect(intersects);
    if (component) selectComponent(component.userData.name, component);
}

function onTouchEnd(event) {
    if (event.changedTouches.length !== 1) return;
    const touch = event.changedTouches[0];
    setMouse(touch.clientX, touch.clientY);
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(scene.children, true);
    const component = getComponentFromIntersect(intersects);
    if (component) selectComponent(component.userData.name, component);
}

function findByName(name) {
    let found = null;
    scene.traverse(function (obj) {
        if (!found && obj.userData && obj.userData.name === name) found = obj;
    });
    return found;
}

function selectComponent(name, object) {
    const info = componentInfo[name];
    if (!info) return;
    if (selectedObject && selectedObject !== object) setHighlight(selectedObject, false);
    selectedObject = object || findByName(name);
    if (selectedObject) setHighlight(selectedObject, true);
    showInfoPanel(info);
    document.querySelectorAll('.part-btn').forEach(function (btn) {
        btn.classList.toggle('is-active', btn.dataset.part === name);
    });
}

function showInfoPanel(info) {
    document.getElementById('component-name').textContent = info.name;
    const box = document.getElementById('component-description');
    box.innerHTML = info.html || ('<p>' + info.description + '</p>');
}

function animate() {
    requestAnimationFrame(animate);

    // Animate all fans
    for (let i = 0; i < fanBlades.length; i++) {
        fanBlades[i].group.rotation.z += fanBlades[i].speed;
        }

    controls.update();
        renderer.render(scene, camera);
}

// Start
function waitForThree() {
    if (typeof THREE !== 'undefined' && typeof THREE.OrbitControls !== 'undefined') {
        init();
    } else {
        setTimeout(waitForThree, 100);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', waitForThree);
} else {
    waitForThree();
}
