(function () {
  'use strict';

  const COLUMNS = [
    { key: 'name', label: 'Supplier Name' },
    { key: 'id', label: 'IFS Cloud Supplier ID' },
    { key: 'category', label: 'Supplier Category' }
  ];

  const CATEGORY_OPTIONS = [
    'Government',
    'Uncategorized',
    'External',
    'Financial',
    'Payroll&Benefits',
    'Union',
    'Customer',
    'Insurance',
    'Internal'
  ];

  function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = '';
    let quoted = false;

    for (let index = 0; index < text.length; index += 1) {
      const character = text[index];
      if (quoted) {
        if (character === '"' && text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else if (character === '"') {
          quoted = false;
        } else {
          field += character;
        }
      } else if (character === '"') {
        quoted = true;
      } else if (character === ',') {
        row.push(field);
        field = '';
      } else if (character === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else if (character !== '\r') {
        field += character;
      }
    }

    if (quoted) throw new Error('The CSV contains an unclosed quoted value.');
    if (field !== '' || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows;
  }

  function protectFormula(value) {
    const stringValue = String(value ?? '');
    return /^\s*[=+\-@]/.test(stringValue) ? `'${stringValue}` : stringValue;
  }

  function escapeCsvValue(value) {
    const safeValue = protectFormula(value);
    return /[",\r\n]/.test(safeValue) ? `"${safeValue.replace(/"/g, '""')}"` : safeValue;
  }

  function createCsv(rows, columns = COLUMNS) {
    const lines = [columns.map((column) => escapeCsvValue(column.label)).join(',')];
    rows.forEach((row) => {
      lines.push(columns.map((column) => escapeCsvValue(row[column.key])).join(','));
    });
    return `\uFEFF${lines.join('\r\n')}`;
  }

  const exported = { COLUMNS, parseCsv, protectFormula, escapeCsvValue, createCsv };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  if (typeof document === 'undefined') return;

  const state = {
    suppliers: [],
    visibleSuppliers: [],
    categoryOptions: [],
    search: '',
    filters: { name: '', id: '', category: '' },
    sort: { key: null, direction: 'ascending' }
  };

  const elements = {
    body: document.querySelector('#supplier-rows'),
    count: document.querySelector('#row-count'),
    error: document.querySelector('#error-message'),
    exportButton: document.querySelector('#export-button'),
    search: document.querySelector('#global-search'),
    sortButtons: Array.from(document.querySelectorAll('.sort-button')),
    filterInputs: Array.from(document.querySelectorAll('[data-filter]'))
  };

  function normalize(value) {
    return String(value ?? '').toLocaleLowerCase();
  }

  function updateVisibleRows() {
    const search = normalize(state.search);
    const filtered = state.suppliers.filter((supplier) => {
      const matchesSearch = !search || COLUMNS.some((column) => normalize(supplier[column.key]).includes(search));
      const matchesColumns = COLUMNS.every((column) => {
        const filter = normalize(state.filters[column.key]);
        return !filter || normalize(supplier[column.key]).includes(filter);
      });
      return matchesSearch && matchesColumns;
    });

    if (state.sort.key) {
      const multiplier = state.sort.direction === 'ascending' ? 1 : -1;
      filtered.sort((left, right) => String(left[state.sort.key]).localeCompare(
        String(right[state.sort.key]), undefined, { numeric: true, sensitivity: 'base' }
      ) * multiplier);
    }
    state.visibleSuppliers = filtered;
    render();
  }

  function render() {
    elements.body.replaceChildren();
    if (state.visibleSuppliers.length === 0) {
      const row = document.createElement('tr');
      row.className = 'empty-row';
      const cell = document.createElement('td');
      cell.colSpan = COLUMNS.length;
      cell.textContent = 'No suppliers match the current filters.';
      row.append(cell);
      elements.body.append(row);
    } else {
      state.visibleSuppliers.forEach((supplier) => {
        const row = document.createElement('tr');
        const nameCell = document.createElement('td');
        const idCell = document.createElement('td');
        const categoryCell = document.createElement('td');
        nameCell.textContent = supplier.name;
        idCell.textContent = supplier.id;

        const select = document.createElement('select');
        select.setAttribute('aria-label', `Category for ${supplier.name}`);
        state.categoryOptions.forEach((category) => {
          const option = document.createElement('option');
          option.value = category;
          option.textContent = category;
          option.selected = category === supplier.category;
          select.append(option);
        });
        select.addEventListener('change', () => {
          supplier.category = select.value;
          updateVisibleRows();
        });
        categoryCell.append(select);
        row.append(nameCell, idCell, categoryCell);
        elements.body.append(row);
      });
    }

    elements.count.textContent = `Showing ${state.visibleSuppliers.length} of ${state.suppliers.length} suppliers`;
    elements.exportButton.disabled = state.visibleSuppliers.length === 0;
  }

  function setSort(column) {
    if (state.sort.key === column) {
      state.sort.direction = state.sort.direction === 'ascending' ? 'descending' : 'ascending';
    } else {
      state.sort = { key: column, direction: 'ascending' };
    }
    elements.sortButtons.forEach((button) => {
      const header = button.closest('th');
      const active = button.dataset.column === state.sort.key;
      header.setAttribute('aria-sort', active ? state.sort.direction : 'none');
      button.querySelector('.sort-indicator').textContent = active
        ? (state.sort.direction === 'ascending' ? '▲' : '▼')
        : '';
    });
    updateVisibleRows();
  }

  function exportVisibleRows() {
    const blob = new Blob([createCsv(state.visibleSuppliers)], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'suppliers-filtered.csv';
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
  }

  function rowsToSuppliers(rows) {
    if (rows.length < 1) throw new Error('The CSV is empty.');
    const headers = rows[0].map((value) => value.trim().replace(/^\uFEFF/, ''));
    const expected = COLUMNS.map((column) => column.label);
    if (!expected.every((header, index) => headers[index] === header)) {
      throw new Error(`Expected columns: ${expected.join(', ')}.`);
    }
    return rows.slice(1)
      .filter((row) => row.some((value) => value.trim() !== ''))
      .map((row) => ({ name: row[0] ?? '', id: row[1] ?? '', category: row[2] ?? '' }));
  }

  async function loadSuppliers() {
    try {
      const response = await fetch('./data/supplier-data.csv');
      if (!response.ok) throw new Error(`Request failed with status ${response.status}.`);
      state.suppliers = rowsToSuppliers(parseCsv(await response.text()));
      state.categoryOptions = CATEGORY_OPTIONS;
      updateVisibleRows();
    } catch (error) {
      elements.error.hidden = false;
      elements.error.textContent = `Supplier data could not be loaded. Check that ./data/supplier-data.csv exists and serve the site through a local web server. ${error.message}`;
      elements.count.textContent = 'No supplier data loaded';
    }
  }

  elements.search.addEventListener('input', (event) => {
    state.search = event.target.value;
    updateVisibleRows();
  });
  elements.filterInputs.forEach((input) => input.addEventListener('input', (event) => {
    state.filters[event.target.dataset.filter] = event.target.value;
    updateVisibleRows();
  }));
  elements.sortButtons.forEach((button) => button.addEventListener('click', () => setSort(button.dataset.column)));
  elements.exportButton.addEventListener('click', exportVisibleRows);
  loadSuppliers();
}());
