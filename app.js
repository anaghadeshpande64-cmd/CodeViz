/* ═══════════════════════════════════════════════════════
   CodeViz — app.js
   ═══════════════════════════════════════════════════════ */

// ─────────────────────────────────────────────
//  STATE
// ─────────────────────────────────────────────
let currentUser = null;
let users       = JSON.parse(localStorage.getItem('cviz_users')   || '{}');
let currentAlgo = 'bubble';
let steps       = [];
let stepIdx     = 0;
let playing     = false;
let playInterval= null;
let speed       = 5;
let history     = JSON.parse(localStorage.getItem('cviz_history') || '[]');

// ─────────────────────────────────────────────
//  PAGE NAVIGATION
// ─────────────────────────────────────────────
function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

function switchTab(tab, el) {
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  document.querySelectorAll('.app-body').forEach(b => b.classList.remove('active'));
  document.getElementById('tab-' + tab).classList.add('active');
  if (tab === 'history') renderHistory();
  if (tab === 'info')    renderInfo();
}

// ─────────────────────────────────────────────
//  AUTH
// ─────────────────────────────────────────────
function validate(id, errId, condition) {
  const el  = document.getElementById(id);
  const err = document.getElementById(errId);
  if (!condition(el.value)) {
    el.classList.add('error-field');
    err.classList.add('show');
    return false;
  }
  el.classList.remove('error-field');
  err.classList.remove('show');
  return true;
}

function handleRegister() {
  const n = validate('reg-name',    'reg-name-err',    v => v.trim().length > 0);
  const e = validate('reg-email',   'reg-email-err',   v => /\S+@\S+\.\S+/.test(v));
  const p = validate('reg-pass',    'reg-pass-err',    v => v.length >= 6);
  const c = validate('reg-confirm', 'reg-confirm-err', v => v === document.getElementById('reg-pass').value);
  if (!n || !e || !p || !c) return;

  const email = document.getElementById('reg-email').value.trim();
  if (users[email]) { showToast('Email already registered.', 'error'); return; }

  const name = document.getElementById('reg-name').value.trim();
  users[email] = { name, password: document.getElementById('reg-pass').value };
  localStorage.setItem('cviz_users', JSON.stringify(users));
  showToast('Account created! Please sign in.', 'success');
  setTimeout(() => showPage('login-page'), 800);
}

function handleLogin() {
  const e = validate('login-email', 'login-email-err', v => v.length > 0);
  if (!e) return;
  const email = document.getElementById('login-email').value.trim();
  const pass  = document.getElementById('login-pass').value;
  const user  = users[email];
  if (!user || user.password !== pass) {
    document.getElementById('login-pass').classList.add('error-field');
    document.getElementById('login-pass-err').classList.add('show');
    return;
  }
  currentUser = { email, name: user.name };
  document.getElementById('nav-username').textContent = user.name.split(' ')[0];
  document.getElementById('nav-avatar').textContent   = user.name[0].toUpperCase();
  showPage('app-page');
  showToast('Welcome back, ' + user.name.split(' ')[0] + '! 👋', 'success');
}

function handleLogout() {
  currentUser = null;
  stopPlay();
  clearViz();
  showPage('login-page');
}

// ─────────────────────────────────────────────
//  ALGORITHM META
// ─────────────────────────────────────────────
const algoInfo = {
  bubble: {
    name: 'Bubble Sort', tag: 'bubble_sort', best: 'O(n)', worst: 'O(n²)',
    time: 'O(n²)', space: 'O(1)',
    desc: 'Bubble Sort repeatedly steps through the list, compares adjacent elements and swaps them if they are in the wrong order. The largest element "bubbles up" to the end in each pass.',
    table: [['Stable','Yes'],['In-place','Yes'],['Type','Comparison'],['Best for','Small arrays']]
  },
  selection: {
    name: 'Selection Sort', tag: 'selection_sort', best: 'O(n²)', worst: 'O(n²)',
    time: 'O(n²)', space: 'O(1)',
    desc: 'Selection Sort divides the list into a sorted and unsorted region. It repeatedly selects the minimum element from the unsorted region and places it at the beginning of the sorted region.',
    table: [['Stable','No'],['In-place','Yes'],['Type','Comparison'],['Best for','Small datasets']]
  },
  insertion: {
    name: 'Insertion Sort', tag: 'insertion_sort', best: 'O(n)', worst: 'O(n²)',
    time: 'O(n²)', space: 'O(1)',
    desc: 'Insertion Sort builds the sorted array one item at a time. It picks each element and inserts it into its correct position among the previously sorted elements.',
    table: [['Stable','Yes'],['In-place','Yes'],['Type','Comparison'],['Best for','Nearly sorted data']]
  },
  merge: {
    name: 'Merge Sort', tag: 'merge_sort', best: 'O(n log n)', worst: 'O(n log n)',
    time: 'O(n log n)', space: 'O(n)',
    desc: 'Merge Sort uses divide-and-conquer. It recursively splits the array into halves, sorts each half, then merges them back together in sorted order.',
    table: [['Stable','Yes'],['In-place','No'],['Type','Divide & Conquer'],['Best for','Large datasets']]
  },
  quick: {
    name: 'Quick Sort', tag: 'quick_sort', best: 'O(n log n)', worst: 'O(n²)',
    time: 'O(n log n)', space: 'O(log n)',
    desc: 'Quick Sort picks a pivot, partitions elements around it (smaller left, larger right), then recursively sorts each partition. Highly efficient in practice with good pivot choice.',
    table: [['Stable','No'],['In-place','Yes'],['Type','Divide & Conquer'],['Best for','General purpose']]
  },
  bsearch: {
    name: 'Binary Search', tag: 'binary_search', best: 'O(1)', worst: 'O(log n)',
    time: 'O(log n)', space: 'O(1)',
    desc: 'Binary Search works on sorted arrays. It repeatedly halves the search space by comparing the target with the middle element, converging on the result very quickly.',
    table: [['Requires sorted','Yes'],['In-place','Yes'],['Type','Search'],['Best for','Sorted large arrays']]
  },
  bst: {
    name: 'BST Insert', tag: 'bst_insert', best: 'O(log n)', worst: 'O(n)',
    time: 'O(log n)', space: 'O(n)',
    desc: 'Binary Search Tree Insert places a new value by comparing it with nodes: go left if smaller, right if larger, until an empty spot is found.',
    table: [['Self-balancing','No'],['Type','Tree'],['Traversal','In-order = sorted'],['Best for','Dynamic datasets']]
  },
  stack: {
    name: 'Stack / Queue', tag: 'stack_queue', best: 'O(1)', worst: 'O(1)',
    time: 'O(1)', space: 'O(n)',
    desc: 'Stack follows LIFO (Last In First Out); Queue follows FIFO (First In First Out). Both are fundamental data structures with O(1) push/pop or enqueue/dequeue operations.',
    table: [['Stack type','LIFO'],['Queue type','FIFO'],['Access','Sequential'],['Best for','Scheduling, undo/redo']]
  },
};

function selectAlgo(id, name, time, space, el) {
  currentAlgo = id;
  document.querySelectorAll('.algo-btn').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
  document.getElementById('algo-tag').textContent = algoInfo[id].tag;
  const info = algoInfo[id];
  document.getElementById('c-time').textContent  = info.time;
  document.getElementById('c-space').textContent = info.space;
  document.getElementById('c-best').textContent  = info.best;
  document.getElementById('c-worst').textContent = info.worst;
  colorComplexity('c-time',  info.time);
  colorComplexity('c-space', info.space);
  colorComplexity('c-best',  info.best);
  colorComplexity('c-worst', info.worst);
  document.getElementById('viz-title').textContent = info.name + ' — Visualization';
  clearViz();
}

function colorComplexity(id, val) {
  const el = document.getElementById(id);
  el.className = 'complexity-value';
  if      (val.includes('1)') || val.includes('log')) el.classList.add('good');
  else if (val.includes('n log'))                      el.classList.add('ok');
  else if (val.includes('n²'))                         el.classList.add('bad');
  else                                                 el.classList.add('ok');
}

// ─────────────────────────────────────────────
//  INPUT HELPERS
// ─────────────────────────────────────────────
function parseInput() {
  return document.getElementById('array-input').value
    .split(',').map(v => parseInt(v.trim())).filter(v => !isNaN(v));
}

function randomArray() {
  const arr = Array.from({ length: 8 }, () => Math.floor(Math.random() * 90) + 5);
  document.getElementById('array-input').value = arr.join(', ');
}

// ─────────────────────────────────────────────
//  ALGORITHM STEP GENERATORS
// ─────────────────────────────────────────────
function bubbleSortSteps(arr) {
  const a = [...arr]; const steps = [];
  steps.push({ array: [...a], highlight: [], sorted: [], text: 'Starting Bubble Sort. Comparing adjacent elements.', phase: 'START' });
  let sorted = [];
  for (let i = 0; i < a.length - 1; i++) {
    for (let j = 0; j < a.length - i - 1; j++) {
      steps.push({ array: [...a], highlight: [j, j+1], sorted: [...sorted], text: `Comparing <strong>${a[j]}</strong> and <strong>${a[j+1]}</strong>`, phase: 'COMPARE' });
      if (a[j] > a[j+1]) {
        [a[j], a[j+1]] = [a[j+1], a[j]];
        steps.push({ array: [...a], highlight: [j, j+1], sorted: [...sorted], text: `<strong>${a[j+1]}</strong> > <strong>${a[j]}</strong> → Swapping!`, phase: 'SWAP' });
      }
    }
    sorted.unshift(a.length - 1 - i);
  }
  sorted = a.map((_, i) => i);
  steps.push({ array: [...a], highlight: [], sorted, text: 'Bubble Sort complete! Array is sorted.', phase: 'DONE' });
  return steps;
}

function selectionSortSteps(arr) {
  const a = [...arr]; const steps = [];
  steps.push({ array: [...a], highlight: [], sorted: [], text: 'Starting Selection Sort. Finding minimum each pass.', phase: 'START' });
  let sorted = [];
  for (let i = 0; i < a.length - 1; i++) {
    let minIdx = i;
    steps.push({ array: [...a], highlight: [minIdx], sorted: [...sorted], text: `Pass ${i+1}: current min = <strong>${a[minIdx]}</strong> at index ${minIdx}`, phase: 'SELECT' });
    for (let j = i + 1; j < a.length; j++) {
      steps.push({ array: [...a], highlight: [minIdx, j], sorted: [...sorted], text: `Comparing <strong>${a[j]}</strong> with current min <strong>${a[minIdx]}</strong>`, phase: 'COMPARE' });
      if (a[j] < a[minIdx]) {
        minIdx = j;
        steps.push({ array: [...a], highlight: [minIdx], sorted: [...sorted], text: `New minimum found: <strong>${a[minIdx]}</strong> at index ${minIdx}`, phase: 'SELECT' });
      }
    }
    if (minIdx !== i) {
      [a[i], a[minIdx]] = [a[minIdx], a[i]];
      steps.push({ array: [...a], highlight: [i, minIdx], sorted: [...sorted], text: `Swapping <strong>${a[i]}</strong> to position ${i}`, phase: 'SWAP' });
    }
    sorted.push(i);
  }
  sorted = a.map((_, i) => i);
  steps.push({ array: [...a], highlight: [], sorted, text: 'Selection Sort complete!', phase: 'DONE' });
  return steps;
}

function insertionSortSteps(arr) {
  const a = [...arr]; const steps = [];
  steps.push({ array: [...a], highlight: [0], sorted: [0], text: 'Insertion Sort: first element is trivially sorted.', phase: 'START' });
  for (let i = 1; i < a.length; i++) {
    let key = a[i]; let j = i - 1;
    steps.push({ array: [...a], highlight: [i], sorted: Array.from({ length: i }, (_, k) => k), text: `Inserting <strong>${key}</strong> into sorted portion.`, phase: 'PICK' });
    while (j >= 0 && a[j] > key) {
      steps.push({ array: [...a], highlight: [j, j+1], sorted: Array.from({ length: i }, (_, k) => k), text: `<strong>${a[j]}</strong> > <strong>${key}</strong>, shifting right`, phase: 'SHIFT' });
      a[j+1] = a[j]; j--;
    }
    a[j+1] = key;
    steps.push({ array: [...a], highlight: [j+1], sorted: Array.from({ length: i+1 }, (_, k) => k), text: `Placed <strong>${key}</strong> at position ${j+1}`, phase: 'PLACE' });
  }
  steps.push({ array: [...a], highlight: [], sorted: a.map((_, i) => i), text: 'Insertion Sort complete!', phase: 'DONE' });
  return steps;
}

function mergeSortSteps(arr) {
  const steps = [];
  steps.push({ array: [...arr], highlight: [], sorted: [], text: 'Merge Sort: divide and conquer.', phase: 'START', mergeRanges: [] });
  const a = [...arr];
  function merge(arr, l, m, r, workArr) {
    const left = workArr.slice(l, m+1), right = workArr.slice(m+1, r+1);
    let i = 0, j = 0, k = l;
    while (i < left.length && j < right.length) {
      steps.push({ array: [...workArr], highlight: [l+i, m+1+j], sorted: [], mergeRanges: [[l,r]], text: `Merging: comparing <strong>${left[i]}</strong> and <strong>${right[j]}</strong>`, phase: 'COMPARE' });
      if (left[i] <= right[j]) workArr[k++] = left[i++];
      else                     workArr[k++] = right[j++];
    }
    while (i < left.length)  workArr[k++] = left[i++];
    while (j < right.length) workArr[k++] = right[j++];
    steps.push({ array: [...workArr], highlight: Array.from({ length: r-l+1 }, (_, x) => l+x), sorted: [], mergeRanges: [[l,r]], text: `Merged subarray [${l}..${r}]`, phase: 'MERGE' });
  }
  function ms(arr, l, r, workArr) {
    if (l < r) {
      const m = Math.floor((l+r)/2);
      steps.push({ array: [...workArr], highlight: [l,r], sorted: [], mergeRanges: [[l,m],[m+1,r]], text: `Splitting [${l}..${r}] → [${l}..${m}] and [${m+1}..${r}]`, phase: 'SPLIT' });
      ms(arr, l, m, workArr);
      ms(arr, m+1, r, workArr);
      merge(arr, l, m, r, workArr);
    }
  }
  ms(a, 0, a.length-1, a);
  steps.push({ array: [...a], highlight: [], sorted: a.map((_, i) => i), mergeRanges: [], text: 'Merge Sort complete!', phase: 'DONE' });
  return steps;
}

function quickSortSteps(arr) {
  const a = [...arr]; const steps = [];
  steps.push({ array: [...a], highlight: [], sorted: [], pivots: [], text: 'Quick Sort: choosing pivots and partitioning.', phase: 'START' });
  const sortedSet = new Set();
  function qs(arr, low, high) {
    if (low < high) {
      const pivot = arr[high];
      steps.push({ array: [...arr], highlight: [high], sorted: [...sortedSet], pivots: [high], text: `Pivot = <strong>${pivot}</strong> (index ${high})`, phase: 'PIVOT' });
      let i = low - 1;
      for (let j = low; j < high; j++) {
        steps.push({ array: [...arr], highlight: [j, high], sorted: [...sortedSet], pivots: [high], text: `Comparing <strong>${arr[j]}</strong> with pivot <strong>${pivot}</strong>`, phase: 'COMPARE' });
        if (arr[j] <= pivot) {
          i++;
          [arr[i], arr[j]] = [arr[j], arr[i]];
          if (i !== j) steps.push({ array: [...arr], highlight: [i, j], sorted: [...sortedSet], pivots: [high], text: `Swapping <strong>${arr[j]}</strong> and <strong>${arr[i]}</strong>`, phase: 'SWAP' });
        }
      }
      [arr[i+1], arr[high]] = [arr[high], arr[i+1]];
      const pi = i + 1;
      sortedSet.add(pi);
      steps.push({ array: [...arr], highlight: [pi], sorted: [...sortedSet], pivots: [], text: `Pivot <strong>${arr[pi]}</strong> placed at final position ${pi}`, phase: 'PLACE' });
      qs(arr, low, pi - 1);
      qs(arr, pi + 1, high);
    } else if (low === high) sortedSet.add(low);
  }
  qs(a, 0, a.length - 1);
  steps.push({ array: [...a], highlight: [], sorted: a.map((_, i) => i), pivots: [], text: 'Quick Sort complete!', phase: 'DONE' });
  return steps;
}

function binarySearchSteps(arr) {
  const sorted = [...arr].sort((a, b) => a - b);
  const target = sorted[Math.floor(Math.random() * sorted.length)];
  const steps = [];
  steps.push({ array: sorted, highlight: [], sorted: [], target, text: `Binary Search for <strong>${target}</strong> in sorted array.`, phase: 'START', lo: 0, hi: sorted.length-1, mid: -1 });
  let lo = 0, hi = sorted.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo+hi)/2);
    steps.push({ array: sorted, highlight: [mid], sorted: [], target, lo, hi, mid, text: `lo=${lo} hi=${hi} → mid=${mid} value=<strong>${sorted[mid]}</strong>`, phase: 'COMPARE' });
    if (sorted[mid] === target) {
      steps.push({ array: sorted, highlight: [mid], sorted: [mid], target, lo, hi, mid, text: `Found <strong>${target}</strong> at index ${mid}!`, phase: 'DONE' });
      return steps;
    } else if (sorted[mid] < target) {
      lo = mid + 1;
      steps.push({ array: sorted, highlight: [mid], sorted: [], target, lo, hi, mid, text: `${sorted[mid]} < ${target} → search right half`, phase: 'SHIFT' });
    } else {
      hi = mid - 1;
      steps.push({ array: sorted, highlight: [mid], sorted: [], target, lo, hi, mid, text: `${sorted[mid]} > ${target} → search left half`, phase: 'SHIFT' });
    }
  }
  steps.push({ array: sorted, highlight: [], sorted: [], target, text: `<strong>${target}</strong> not found.`, phase: 'DONE', lo: -1, hi: -1, mid: -1 });
  return steps;
}

function bstSteps(arr) {
  const vals = arr.slice(0, 7);
  const steps = [];
  const tree = { val: null, left: null, right: null };
  steps.push({ nodes: [], text: 'BST Insert: inserting values one by one.', phase: 'START', insertPath: [] });
  const nodeList = [];

  function insertNode(val) {
    const path = [];
    if (!tree.val && tree.val !== 0) {
      tree.val = val;
      nodeList.push({ id: 0, val, depth: 0, pos: 0, parent: -1, side: 'root' });
      steps.push({ nodes: JSON.parse(JSON.stringify(nodeList)), text: `Insert <strong>${val}</strong> as root.`, phase: 'INSERT', insertPath: [], newNode: 0 });
      return;
    }
    function ins(node, v, depth, pos, parentId) {
      if (v < node.val) {
        path.push({ id: nodeList.findIndex(n => n.val === node.val), dir: 'left' });
        if (!node.left) {
          node.left = { val: v, left: null, right: null };
          const id = nodeList.length;
          nodeList.push({ id, val: v, depth, pos: pos - Math.pow(2, 3-depth), parent: parentId, side: 'left' });
          steps.push({ nodes: JSON.parse(JSON.stringify(nodeList)), text: `<strong>${v}</strong> < <strong>${node.val}</strong> → go left. Inserted!`, phase: 'INSERT', insertPath: [...path], newNode: id });
        } else {
          steps.push({ nodes: JSON.parse(JSON.stringify(nodeList)), text: `<strong>${v}</strong> < <strong>${node.val}</strong> → go left`, phase: 'COMPARE', insertPath: [...path] });
          ins(node.left, v, depth+1, pos - Math.pow(2, 3-depth), nodeList.findIndex(n => n.val === node.val));
        }
      } else {
        path.push({ id: nodeList.findIndex(n => n.val === node.val), dir: 'right' });
        if (!node.right) {
          node.right = { val: v, left: null, right: null };
          const id = nodeList.length;
          nodeList.push({ id, val: v, depth, pos: pos + Math.pow(2, 3-depth), parent: parentId, side: 'right' });
          steps.push({ nodes: JSON.parse(JSON.stringify(nodeList)), text: `<strong>${v}</strong> >= <strong>${node.val}</strong> → go right. Inserted!`, phase: 'INSERT', insertPath: [...path], newNode: id });
        } else {
          steps.push({ nodes: JSON.parse(JSON.stringify(nodeList)), text: `<strong>${v}</strong> >= <strong>${node.val}</strong> → go right`, phase: 'COMPARE', insertPath: [...path] });
          ins(node.right, v, depth+1, pos + Math.pow(2, 3-depth), nodeList.findIndex(n => n.val === node.val));
        }
      }
    }
    ins(tree, val, 1, 4, 0);
  }

  vals.forEach(v => insertNode(v));
  steps.push({ nodes: JSON.parse(JSON.stringify(nodeList)), text: 'BST construction complete!', phase: 'DONE', insertPath: [] });
  return steps;
}

function stackSteps(arr) {
  const vals = arr.slice(0, 6);
  const steps = [];
  const stack = [];
  steps.push({ stack: [], queue: [], text: 'Stack (LIFO) & Queue (FIFO) operations.', phase: 'START', op: '', val: null });
  vals.forEach(v => {
    stack.push(v);
    steps.push({ stack: [...stack], queue: [], text: `PUSH <strong>${v}</strong> onto stack`, phase: 'PUSH', op: 'push', val: v });
  });
  for (let i = 0; i < 3 && stack.length; i++) {
    const v = stack.pop();
    steps.push({ stack: [...stack], queue: [], text: `POP → removed <strong>${v}</strong> from top (LIFO)`, phase: 'POP', op: 'pop', val: v });
  }
  steps.push({ stack: [...stack], queue: [], text: 'Stack operations complete!', phase: 'DONE', op: '', val: null });
  return steps;
}

// ─────────────────────────────────────────────
//  VISUALIZATION RUNNER
// ─────────────────────────────────────────────
function runVisualization() {
  stopPlay();
  const arr = parseInput();
  if (!arr.length) { showToast('Please enter valid numbers.', 'error'); return; }

  if      (currentAlgo === 'bubble')    steps = bubbleSortSteps(arr);
  else if (currentAlgo === 'selection') steps = selectionSortSteps(arr);
  else if (currentAlgo === 'insertion') steps = insertionSortSteps(arr);
  else if (currentAlgo === 'merge')     steps = mergeSortSteps(arr);
  else if (currentAlgo === 'quick')     steps = quickSortSteps(arr);
  else if (currentAlgo === 'bsearch')   steps = binarySearchSteps(arr);
  else if (currentAlgo === 'bst')       steps = bstSteps(arr);
  else if (currentAlgo === 'stack')     steps = stackSteps(arr);

  stepIdx = 0;
  document.getElementById('viz-placeholder').classList.add('hidden');
  updateStep();
  updateStepUI();

  const info = algoInfo[currentAlgo];
  history.unshift({ algo: info.name, tag: info.tag, time: new Date().toLocaleTimeString(), arr: arr.slice(0,5).join(', '), steps: steps.length });
  if (history.length > 20) history.pop();
  localStorage.setItem('cviz_history', JSON.stringify(history));
  showToast(steps.length + ' steps generated for ' + info.name, 'info');
}

function clearViz() {
  stopPlay();
  steps = []; stepIdx = 0;
  const svg = document.getElementById('viz-canvas');
  svg.innerHTML = '';
  document.getElementById('viz-placeholder').classList.remove('hidden');
  document.getElementById('step-cur').textContent   = '0';
  document.getElementById('step-total').textContent = '0';
  document.getElementById('step-badge').textContent = 'READY';
  document.getElementById('step-text').textContent  = 'Choose an algorithm and press Visualize to begin.';
  document.getElementById('prog-bar').style.width   = '0%';
  document.getElementById('prog-pct').textContent   = '0%';
}

// ─────────────────────────────────────────────
//  RENDER STEP
// ─────────────────────────────────────────────
function updateStep() {
  if (!steps.length) return;
  const s = steps[stepIdx];
  if (!s) return;
  if      (currentAlgo === 'bst')   renderBST(s);
  else if (currentAlgo === 'stack') renderStack(s);
  else                              renderBars(s);
  document.getElementById('step-badge').textContent = s.phase;
  document.getElementById('step-text').innerHTML    = s.text;
}

function updateStepUI() {
  const cur = stepIdx + 1, total = steps.length;
  document.getElementById('step-cur').textContent   = cur;
  document.getElementById('step-total').textContent = total;
  const pct = total > 1 ? Math.round((stepIdx / (total-1)) * 100) : 100;
  document.getElementById('prog-bar').style.width = pct + '%';
  document.getElementById('prog-pct').textContent = pct + '%';
}

/* ── BAR CHART ── */
function renderBars(s) {
  const svg = document.getElementById('viz-canvas');
  const W   = svg.clientWidth  || svg.parentElement.clientWidth  || 700;
  const H   = svg.clientHeight || 340;
  const arr = s.array;
  const max = Math.max(...arr, 1);
  const n   = arr.length;
  const barW = Math.min(60, (W - 40) / n - 8);
  const gap  = (W - 40 - n * barW) / (n + 1);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = '';

  // Background grid
  for (let i = 1; i <= 4; i++) {
    const y = H - 40 - ((H - 60) * i / 4);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', 20); line.setAttribute('x2', W-20);
    line.setAttribute('y1', y);  line.setAttribute('y2', y);
    line.setAttribute('stroke', '#2a2a3a'); line.setAttribute('stroke-width', '1');
    svg.appendChild(line);
  }

  // Search range highlight
  if (s.lo !== undefined && s.hi !== undefined && s.lo >= 0) {
    const lx = 20 + gap + s.lo * (barW + gap);
    const hx = 20 + gap + s.hi * (barW + gap) + barW;
    const bracket = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bracket.setAttribute('x', lx); bracket.setAttribute('y', 10);
    bracket.setAttribute('width', Math.max(0, hx - lx)); bracket.setAttribute('height', H - 55);
    bracket.setAttribute('rx', 4); bracket.setAttribute('fill', 'rgba(44,106,160,0.08)');
    bracket.setAttribute('stroke', '#2a6aa0'); bracket.setAttribute('stroke-width', '1');
    svg.appendChild(bracket);
  }

  arr.forEach((val, i) => {
    const bH = Math.max(8, ((H - 60) * val) / max);
    const x  = 20 + gap + i * (barW + gap);
    const y  = H - 40 - bH;
    let fill = '#4a4a6a';
    if      (s.sorted  && s.sorted.includes(i))                       fill = '#4ade80';
    else if (s.highlight && s.highlight.includes(i) && s.phase === 'SWAP')   fill = '#ff6a9b';
    else if (s.highlight && s.highlight.includes(i) && s.phase === 'MERGE')  fill = '#ff6a9b';
    else if (s.highlight && s.highlight.includes(i))                  fill = '#7c6aff';
    else if (s.pivots   && s.pivots.includes(i))                      fill = '#fbbf24';
    else if (s.mid !== undefined && s.mid === i)                      fill = '#fbbf24';
    else if (s.lo !== undefined && s.hi !== undefined && i >= s.lo && i <= s.hi) fill = '#2a6aa0';

    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', x); rect.setAttribute('y', y);
    rect.setAttribute('width', barW); rect.setAttribute('height', bH);
    rect.setAttribute('rx', 4); rect.setAttribute('fill', fill);
    rect.style.filter = s.highlight?.includes(i) ? `drop-shadow(0 0 8px ${fill})` : 'none';
    rect.style.transition = 'all 0.25s cubic-bezier(.22,.68,0,1.2)';
    svg.appendChild(rect);

    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.setAttribute('x', x + barW/2); label.setAttribute('y', y - 5);
    label.setAttribute('text-anchor', 'middle'); label.setAttribute('font-size', '11');
    label.setAttribute('fill', s.highlight?.includes(i) ? '#fff' : '#6a6a80');
    label.setAttribute('font-family', 'Space Mono, monospace');
    label.textContent = val;
    svg.appendChild(label);

    const idx = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    idx.setAttribute('x', x + barW/2); idx.setAttribute('y', H - 22);
    idx.setAttribute('text-anchor', 'middle'); idx.setAttribute('font-size', '10');
    idx.setAttribute('fill', '#3a3a50'); idx.setAttribute('font-family', 'Space Mono, monospace');
    idx.textContent = i;
    svg.appendChild(idx);
  });
}

/* ── BST ── */
function renderBST(s) {
  const svg = document.getElementById('viz-canvas');
  const W   = svg.clientWidth  || svg.parentElement.clientWidth || 700;
  const H   = svg.clientHeight || 340;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = '';
  const nodes = s.nodes;
  if (!nodes || !nodes.length) return;

  const depthH = (H - 40) / 5;

  function getX(n) { return (W/2) + n.pos * (W / (Math.pow(2, n.depth + 1) || 1)) * 0.6; }
  function getY(n) { return 40 + n.depth * depthH; }

  // Draw edges first
  nodes.forEach(n => {
    if (n.parent >= 0) {
      const p    = nodes[n.parent];
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', getX(p)); line.setAttribute('y1', getY(p));
      line.setAttribute('x2', getX(n)); line.setAttribute('y2', getY(n));
      line.setAttribute('stroke', s.insertPath?.some(p2 => p2.id === n.parent) ? '#7c6aff' : '#2a2a3a');
      line.setAttribute('stroke-width', '2');
      svg.appendChild(line);
    }
  });

  // Draw nodes
  nodes.forEach((n, i) => {
    const cx     = getX(n), cy = getY(n);
    const isNew  = s.newNode === i;
    const isPath = s.insertPath?.some(p => p.id === i);
    let fill = '#4a4a6a';
    if      (s.phase === 'DONE') fill = '#4ade80';
    else if (isNew)              fill = '#ff6a9b';
    else if (isPath)             fill = '#7c6aff';

    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', cx); circle.setAttribute('cy', cy); circle.setAttribute('r', 20);
    circle.setAttribute('fill', fill); circle.setAttribute('stroke', isNew ? '#fff' : '#2a2a3a');
    circle.setAttribute('stroke-width', '2');
    if (isNew) circle.style.filter = `drop-shadow(0 0 10px ${fill})`;
    svg.appendChild(circle);

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', cx); text.setAttribute('y', cy + 4);
    text.setAttribute('text-anchor', 'middle'); text.setAttribute('font-size', '12');
    text.setAttribute('font-weight', '700');    text.setAttribute('fill', '#fff');
    text.setAttribute('font-family', 'Space Mono, monospace');
    text.textContent = n.val;
    svg.appendChild(text);
  });
}

/* ── STACK ── */
function renderStack(s) {
  const svg = document.getElementById('viz-canvas');
  const W   = svg.clientWidth  || svg.parentElement.clientWidth || 700;
  const H   = svg.clientHeight || 340;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = '';
  const stack = s.stack;
  const boxH  = 44, cx = W/2;
  const baseY = H - 40;

  const cont = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  cont.setAttribute('x', cx - 50); cont.setAttribute('y', baseY - boxH * 8 - 10);
  cont.setAttribute('width', 100); cont.setAttribute('height', boxH * 8 + 10);
  cont.setAttribute('rx', 4); cont.setAttribute('fill', 'none');
  cont.setAttribute('stroke', '#2a2a3a'); cont.setAttribute('stroke-width', '2');
  svg.appendChild(cont);

  const lbl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  lbl.setAttribute('x', cx); lbl.setAttribute('y', baseY - boxH * 8 - 20);
  lbl.setAttribute('text-anchor', 'middle'); lbl.setAttribute('font-size', '11');
  lbl.setAttribute('fill', '#6a6a80'); lbl.setAttribute('font-family', 'Space Mono, monospace');
  lbl.textContent = 'STACK (LIFO)';
  svg.appendChild(lbl);

  stack.forEach((v, i) => {
    const ry    = baseY - (i+1) * boxH;
    const isTop = i === stack.length - 1;
    const fill  = isTop && s.op === 'push' ? '#7c6aff' : (isTop ? '#4a4a6a' : '#2a2a3a');

    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', cx - 46); rect.setAttribute('y', ry + 2);
    rect.setAttribute('width', 92);  rect.setAttribute('height', boxH - 4);
    rect.setAttribute('rx', 4);      rect.setAttribute('fill', fill);
    if (isTop) rect.style.filter = 'drop-shadow(0 0 8px #7c6aff)';
    svg.appendChild(rect);

    const txt = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    txt.setAttribute('x', cx); txt.setAttribute('y', ry + boxH/2 + 4);
    txt.setAttribute('text-anchor', 'middle'); txt.setAttribute('font-size', '14');
    txt.setAttribute('font-weight', '700');    txt.setAttribute('fill', '#fff');
    txt.setAttribute('font-family', 'Space Mono, monospace');
    txt.textContent = v;
    svg.appendChild(txt);

    if (isTop) {
      const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      arrow.setAttribute('x', cx + 60); arrow.setAttribute('y', ry + boxH/2 + 4);
      arrow.setAttribute('font-size', '11'); arrow.setAttribute('fill', '#7c6aff');
      arrow.setAttribute('font-family', 'Space Mono, monospace');
      arrow.textContent = '← TOP';
      svg.appendChild(arrow);
    }
  });

  if (!stack.length) {
    const empty = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    empty.setAttribute('x', cx); empty.setAttribute('y', baseY - 20);
    empty.setAttribute('text-anchor', 'middle'); empty.setAttribute('font-size', '12');
    empty.setAttribute('fill', '#3a3a50'); empty.setAttribute('font-family', 'Space Mono, monospace');
    empty.textContent = '[ empty ]';
    svg.appendChild(empty);
  }
}

// ─────────────────────────────────────────────
//  PLAYBACK CONTROLS
// ─────────────────────────────────────────────
function togglePlay() {
  if (playing) stopPlay();
  else         startPlay();
}

function startPlay() {
  if (!steps.length || stepIdx >= steps.length - 1) restartViz();
  playing = true;
  document.getElementById('play-btn').textContent = '⏸';
  const delay = 1100 - speed * 100;
  playInterval = setInterval(() => {
    if (stepIdx < steps.length - 1) { stepIdx++; updateStep(); updateStepUI(); }
    else { stopPlay(); showToast('Animation complete! 🎉', 'success'); }
  }, delay);
}

function stopPlay() {
  playing = false;
  document.getElementById('play-btn').textContent = '▶';
  if (playInterval) { clearInterval(playInterval); playInterval = null; }
}

function stepForward() { stopPlay(); if (steps.length && stepIdx < steps.length-1) { stepIdx++; updateStep(); updateStepUI(); } }
function stepBack()    { stopPlay(); if (steps.length && stepIdx > 0)              { stepIdx--; updateStep(); updateStepUI(); } }
function restartViz()  { stopPlay(); stepIdx = 0; if (steps.length) { updateStep(); updateStepUI(); } }
function jumpEnd()     { stopPlay(); if (steps.length) { stepIdx = steps.length-1; updateStep(); updateStepUI(); } }

function updateSpeed(v) {
  speed = parseInt(v);
  document.getElementById('speed-label').textContent = v + 'x';
  if (playing) { stopPlay(); startPlay(); }
}

// ─────────────────────────────────────────────
//  HISTORY & INFO
// ─────────────────────────────────────────────
const algoIcons = {
  'Bubble Sort':'🫧', 'Selection Sort':'🎯', 'Insertion Sort':'📌',
  'Merge Sort':'🔀',  'Quick Sort':'⚡',      'Binary Search':'🔍',
  'BST Insert':'🌳',  'Stack / Queue':'📚'
};

function renderHistory() {
  const el = document.getElementById('history-list');
  if (!history.length) {
    el.innerHTML = '<div style="padding:20px;text-align:center;color:var(--muted);font-family:var(--font-mono);font-size:13px;">No runs yet. Run a visualization first!</div>';
    return;
  }
  el.innerHTML = history.map(h => `
    <div class="history-item" onclick="replayHistory('${h.tag}')">
      <div class="history-icon">${algoIcons[h.algo] || '📊'}</div>
      <div class="history-meta">
        <div class="history-title">${h.algo}</div>
        <div class="history-time">Input: [${h.arr}]  •  ${h.time}</div>
      </div>
      <div class="history-badge">${h.steps} steps</div>
    </div>
  `).join('');
}

function replayHistory(tag) {
  const entry = Object.entries(algoInfo).find(([, v]) => v.tag === tag);
  if (!entry) return;
  const [key] = entry;
  const keys  = ['bubble','selection','insertion','merge','quick','bsearch','bst','stack'];
  document.querySelectorAll('.algo-btn').forEach((b, i) => {
    if (keys[i] === key) b.click();
  });
  switchTab('visualizer', document.querySelector('[data-tab="visualizer"]'));
}

function renderInfo() {
  const info = algoInfo[currentAlgo];
  document.getElementById('info-algo-name').textContent = info.name;
  document.getElementById('info-desc').innerHTML = `
    <h3>${info.name}</h3>
    <p>${info.desc}</p>
    <p>Time: <strong style="color:var(--accent)">${info.time}</strong> &nbsp;|&nbsp; Space: <strong style="color:var(--accent3)">${info.space}</strong></p>
  `;
  document.getElementById('info-table').innerHTML =
    info.table.map(([k,v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('') +
    `<tr><td>Best</td><td style="color:var(--success)">${info.best}</td></tr>` +
    `<tr><td>Worst</td><td style="color:var(--error)">${info.worst}</td></tr>`;
}

// ─────────────────────────────────────────────
//  TOAST
// ─────────────────────────────────────────────
let toastTimer;
function showToast(msg, type = 'info') {
  const t    = document.getElementById('toast');
  const icons = { success: '✓', error: '✕', info: 'ℹ' };
  document.getElementById('toast-icon').textContent = icons[type] || 'ℹ';
  document.getElementById('toast-msg').textContent  = msg;
  t.className = 'toast ' + type;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3000);
}

// ─────────────────────────────────────────────
//  KEYBOARD SHORTCUTS
// ─────────────────────────────────────────────
document.addEventListener('keydown', e => {
  if (!steps.length) return;
  if (e.key === 'ArrowRight')              stepForward();
  if (e.key === 'ArrowLeft')               stepBack();
  if (e.key === ' ')  { e.preventDefault(); togglePlay(); }
  if (e.key === 'r' || e.key === 'R')      restartViz();
});

// ─────────────────────────────────────────────
//  INIT
// ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  selectAlgo('bubble', 'Bubble Sort', 'O(n²)', 'O(1)', document.querySelector('.algo-btn.active'));
  renderInfo();
  document.getElementById('reg-confirm').addEventListener('keydown', e => { if (e.key === 'Enter') handleRegister(); });
  document.getElementById('login-pass').addEventListener('keydown',  e => { if (e.key === 'Enter') handleLogin(); });
});
