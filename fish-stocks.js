function createFishStocks(panel) {
  const ukSpecies = [
    'Common carp', 'Mirror carp', 'Crucian carp', 'Grass carp', 'F1 carp', 'Roach', 'Rudd',
    'Common bream', 'Silver bream', 'Tench', 'Perch', 'Pike', 'Zander', 'Chub', 'Barbel',
    'Ide', 'Gudgeon', 'Bleak', 'Trout', 'Eel', 'Other'
  ];
  const carpBands = ['Under 2 lb', '2–5 lb', '5–10 lb', '10–15 lb', '15 lb+'];
  const number = new Intl.NumberFormat('en-GB', { maximumSignificantDigits: 21 });
  const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
  const speciesList = panel.querySelector('#speciesRecords');
  const historyList = panel.querySelector('#stockingEvents');
  const speciesEditor = panel.querySelector('#speciesEditor');
  const historyEditor = panel.querySelector('#stockingEditor');
  const addSpecies = panel.querySelector('#addSpecies');
  const addEvent = panel.querySelector('#addStockingEvent');
  const bands = panel.querySelector('#weightBands');
  const distribution = panel.querySelector('.stocks-distribution');
  const bandSummary = panel.querySelector('#bandSummary');
  const suggestBands = panel.querySelector('#addCarpBands');
  const feedback = panel.querySelector('#stocksFeedback');
  let data = { speciesRecords: [], stockingHistory: [] };
  let editing = null;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function speciesKey(name) {
    return name.trim().replace(/\s+/g, ' ').toLowerCase();
  }

  // Weights are stored as an object and exact integer dram total (16 dr = 1 oz, 16 oz = 1 lb).
  function weightFromFields(form, prefix) {
    const lb=form.elements[prefix+'Lb'].value, oz=form.elements[prefix+'Oz'].value, dr=form.elements[prefix+'Dr'].value;
    if(lb===''&&oz===''&&dr==='') return null;
    const L=lb===''?0:Number(lb), O=oz===''?0:Number(oz), D=dr===''?0:Number(dr);
    if(!Number.isSafeInteger(L)||L<0||!Number.isInteger(O)||O<0||O>15||!Number.isInteger(D)||D<0||D>15) throw new Error('Weight fields must be non-negative whole numbers; ounces and drams must be 0–15.');
    const totalDrams=L*256+O*16+D; if(!Number.isSafeInteger(totalDrams)) throw new Error('Weight is too large.');
    return {lb:L,oz:O,dr:D,totalDrams};
  }
  function setWeightFields(form,prefix,w){ const names=[prefix+'Lb',prefix+'Oz',prefix+'Dr']; names.forEach(n=>form.elements[n].value=''); if(w){form.elements[names[0]].value=w.lb??Math.floor(w.totalDrams/256);form.elements[names[1]].value=w.oz??Math.floor((w.totalDrams%256)/16);form.elements[names[2]].value=w.dr??(w.totalDrams%16);} }
  function formatWeight(w){ if(!w)return ''; const t=w.totalDrams??((w.lb||0)*256+(w.oz||0)*16+(w.dr||0)); return `${Math.floor(t/256)} lb ${Math.floor((t%256)/16)} oz ${t%16} dr`; }


  function sumCounts(records, field) {
    return records.reduce((total, record) => total + BigInt(record[field]), 0n);
  }

  function bandTotals(total, population) {
    const difference = population - total;
    const summary = `${number.format(total)} fish across weight bands.`;
    if (difference < 0n) return `${summary} Warning: this exceeds the population estimate by ${number.format(-difference)}.`;
    if (difference > 0n) return `${summary} ${number.format(difference)} fish not yet accounted for.`;
    return summary;
  }

  function updateBandSummary() {
    const fields = [...bands.querySelectorAll('[name="bandPopulation"]')];
    const estimate = speciesEditor.elements.populationEstimate;
    suggestBands.disabled = fields.length > 0;
    const haveEstimate = estimate.validity.valid;
    const population = haveEstimate ? BigInt(estimate.valueAsNumber) : 0n;
    const total = fields.reduce((sum, field) => sum + (field.validity.valid ? BigInt(field.valueAsNumber) : 0n), 0n);
    bandSummary.textContent = !fields.length ? 'No weight bands entered.' : !haveEstimate
      ? `${number.format(total)} fish across weight bands.` : bandTotals(total, population);
    bandSummary.classList.toggle('stocks-warning', haveEstimate && total > population);
  }

  function addBand({ label = '', population = '' } = {}) {
    const row = document.getElementById('weightBandTemplate').content.firstElementChild.cloneNode(true);
    const labelInput = row.querySelector('[name="bandLabel"]');
    labelInput.value = label;
    row.querySelector('[name="bandPopulation"]').value = population;
    row.querySelector('button').onclick = () => {
      row.remove();
      updateBandSummary();
      panel.querySelector('#addWeightBand').focus();
    };
    bands.append(row);
    return labelInput;
  }

  function configurePicker(form, species = '') {
    const choice = form.elements.speciesChoice;
    const custom = form.elements.customSpecies;
    const names = [...new Set([...ukSpecies, ...(form === historyEditor ? data.speciesRecords.map(record => record.species) : [])])];
    const useCustom = species !== '' && !names.includes(species);
    choice.replaceChildren(new Option('Choose a species', '', true, true));
    names.forEach(name => choice.add(new Option(name, `species:${name}`)));
    choice.add(new Option('Enter a custom species…', 'custom'));
    choice.value = useCustom ? 'custom' : species ? `species:${species}` : '';
    custom.value = useCustom ? species : '';
    choice.onchange = () => {
      const showCustom = choice.value === 'custom';
      custom.closest('label').hidden = !showCustom;
      custom.required = showCustom;
    };
    choice.onchange();
  }

  function editorError(message, focus) {
    editing.form.querySelector('.stocks-error').textContent = message;
    if (focus) focus.focus();
  }

  function finishEditing() {
    if (!editing) return true;
    panel.open = true;
    editorError('Save this record or cancel editing before continuing.', editing.form.querySelector('h3'));
    return false;
  }

  function openEditor(form, index, trigger) {
    if (!finishEditing()) return;
    const isSpecies = form === speciesEditor;
    const records = isSpecies ? data.speciesRecords : data.stockingHistory;
    const record = records[index];
    form.reset();
    configurePicker(form, record?.species);
    const fieldNames = isSpecies ? ['populationEstimate', 'confidence'] : ['date', 'quantity', 'source'];
    if (record) [...fieldNames, 'notes'].forEach(name => form.elements[name].value = record[name] ?? '');
    (isSpecies?['minWeight','maxWeight','averageWeight']:['averageWeight']).forEach(prefix=>setWeightFields(form,prefix,record?.[prefix]));
    if (isSpecies) {
      bands.replaceChildren();
      (record?.sizeDistribution || []).forEach(addBand);
      distribution.open = bands.childElementCount > 0;
      updateBandSummary();
    }
    editing = { form, index, trigger };
    editorError('');
    feedback.textContent = '';
    const title = form.querySelector('h3');
    title.textContent = isSpecies ? (record ? 'Edit species' : 'Add a species')
      : (record ? 'Edit stocking event' : 'Add a stocking event');
    form.hidden = false;
    title.focus();
  }

  function closeEditor() {
    editing.form.hidden = true;
    const trigger = editing.trigger;
    editing = null;
    return trigger;
  }

  function renderList(list, records, form, addButton, reveal) {
    const isSpecies = form === speciesEditor;
    const openRecords = new Set([...list.children].filter(card => card.open).map(card => card.stockRecord));
    list.replaceChildren();
    if (!records.length) {
      list.append(element('p', isSpecies ? 'No species recorded yet.' : 'No stocking events recorded yet.', 'hint'));
      return;
    }
    const entries = records.map((record, index) => ({ record, index }));
    if (!isSpecies) entries.sort((first, second) => second.record.date.localeCompare(first.record.date));
    entries.forEach(({ record, index }) => {
      const card = element('details', '', 'stocks-record');
      card.stockRecord = record;
      card.open = record === reveal || openRecords.has(record);
      const summary = element('summary', '');
      const meta = isSpecies
        ? `${number.format(record.populationEstimate)} fish · ${record.confidence}`
        : `${date.format(new Date(record.date))} · ${number.format(record.quantity)} stocked`;
      summary.append(element('strong', record.species), element('span', meta, 'stocks-record-meta'));
      const body = element('div', '', 'stocks-record-body');
      const weights = isSpecies ? [['minWeight', 'Minimum known weight'], ['maxWeight', 'Maximum known weight'], ['averageWeight', 'Average weight']]
        : [['averageWeight', 'Average weight at stocking']];
      weights.forEach(([field, label]) => {
        if (record[field] != null) body.append(element('p', `${label}: ${formatWeight(record[field])}`));
      });
      if (isSpecies) {
        if (record.sizeDistribution?.length) {
          const total = sumCounts(record.sizeDistribution, 'population');
          const population = BigInt(record.populationEstimate);
          const list = element('ul', '');
          record.sizeDistribution.forEach(band => list.append(element('li', `${band.label}: ${number.format(band.population)} fish`)));
          body.append(element('strong', 'Size distribution'), list,
            element('p', bandTotals(total, population), total > population ? 'stocks-warning' : 'hint'));
        } else {
          body.append(element('p', 'No size distribution recorded.', 'hint'));
        }
      }
      if (record.source) body.append(element('p', `Source: ${record.source}`));
      if (record.notes) body.append(element('p', `Notes: ${record.notes}`, 'stocks-note'));
      const actions = element('div', '', 'stocks-actions');
      const edit = element('button', isSpecies ? 'Edit species' : 'Edit event', 'secondary');
      const remove = element('button', isSpecies ? 'Delete species' : 'Delete event', 'danger');
      edit.type = remove.type = 'button';
      edit.onclick = () => openEditor(form, index, edit);
      remove.onclick = () => {
        if (!finishEditing() || !confirm(isSpecies ? `Delete the current stock estimate for ${record.species}?` : `Delete this ${record.species} stocking event?`)) return;
        records.splice(index, 1);
        renderList(list, records, form, addButton);
        updateSummary();
        feedback.textContent = isSpecies ? 'Species deleted.' : 'Stocking event deleted.';
        addButton.focus();
      };
      actions.append(edit, remove);
      body.append(actions);
      card.append(summary, body);
      list.append(card);
      if (record === reveal) summary.focus();
    });
  }

  function updateSummary() {
    const speciesCount = data.speciesRecords.length;
    const total = sumCounts(data.speciesRecords, 'populationEstimate');
    panel.querySelector('#stockSummary').textContent = `${number.format(speciesCount)} species · ${number.format(total)} estimated fish`;
  }

  function saveRecord(form) {
    const isSpecies = form === speciesEditor;
    const fields = form.elements;
    const isCustom = fields.speciesChoice.value === 'custom';
    const species = isCustom ? fields.customSpecies.value.trim() : fields.speciesChoice.value.slice('species:'.length);
    const records = isSpecies ? data.speciesRecords : data.stockingHistory;
    if (!species) return editorError('Enter a species name.', fields.customSpecies);
    if (isSpecies && records.some((record, index) => index !== editing.index && speciesKey(record.species) === speciesKey(species))) {
      return editorError(`${species} already has a stock estimate. Edit the existing record instead.`, isCustom ? fields.customSpecies : fields.speciesChoice);
    }
    const record = {
      species,
      averageWeight: weightFromFields(form,'averageWeight'),
      notes: fields.notes.value.trim()
    };
    if (isSpecies) {
      const blankBand = [...bands.querySelectorAll('[name="bandLabel"]')].find(field => !field.value.trim());
      if (blankBand) {
        distribution.open = true;
        return editorError('Enter a label for each weight band or remove the blank band.', blankBand);
      }
      Object.assign(record, {
        populationEstimate: fields.populationEstimate.valueAsNumber,
        confidence: fields.confidence.value,
        minWeight: weightFromFields(form,'minWeight'),
        maxWeight: weightFromFields(form,'maxWeight'),
        sizeDistribution: [...bands.children].map(row => ({
          label: row.querySelector('[name="bandLabel"]').value.trim(),
          population: row.querySelector('[name="bandPopulation"]').valueAsNumber
        }))
      });
    } else {
      Object.assign(record, { date: fields.date.value, quantity: fields.quantity.valueAsNumber, source: fields.source.value.trim() });
    }
    if (editing.index === undefined) records.push(record);
    else records[editing.index] = record;
    closeEditor();
    renderList(isSpecies ? speciesList : historyList, records, form, isSpecies ? addSpecies : addEvent, record);
    updateSummary();
    feedback.textContent = isSpecies ? 'Species saved to this project.' : 'Stocking event saved to this project.';
  }

  function load(stocks) {
    const speciesRecords = stocks?.speciesRecords ?? [];
    const stockingHistory = stocks?.stockingHistory ?? [];
    const validCount = count => Number.isSafeInteger(count) && count >= 0;
    const validWeight = weight => weight == null || (typeof weight==='object' && Number.isSafeInteger(weight.totalDrams) && weight.totalDrams>=0 && Number.isInteger(weight.lb)&&weight.lb>=0&&Number.isInteger(weight.oz)&&weight.oz>=0&&weight.oz<=15&&Number.isInteger(weight.dr)&&weight.dr>=0&&weight.dr<=15 && weight.totalDrams===weight.lb*256+weight.oz*16+weight.dr);
    const validSpecies = record => typeof record?.species === 'string' && record.species.trim() !== '';
    const validBand = band => typeof band?.label === 'string' && band.label.trim() !== '' && validCount(band.population);
    const validEstimate = record => validSpecies(record) && validCount(record.populationEstimate) &&
      ['Confirmed', 'Estimated', 'Speculative'].includes(record.confidence) &&
      [record.minWeight, record.maxWeight, record.averageWeight].every(validWeight) &&
      (record.sizeDistribution == null || (Array.isArray(record.sizeDistribution) && record.sizeDistribution.every(validBand)));
    const validEvent = record => validSpecies(record) && validCount(record.quantity) && validWeight(record.averageWeight) &&
      typeof record.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(record.date) && Number.isFinite(Date.parse(record.date));
    if ((stocks != null && (typeof stocks !== 'object' || Array.isArray(stocks))) ||
        !Array.isArray(speciesRecords) || !speciesRecords.every(validEstimate) ||
        !Array.isArray(stockingHistory) || !stockingHistory.every(validEvent)) {
      throw new Error('Invalid fish stock records');
    }
    data = { speciesRecords, stockingHistory };
    feedback.textContent = '';
    renderList(speciesList, data.speciesRecords, speciesEditor, addSpecies);
    renderList(historyList, data.stockingHistory, historyEditor, addEvent);
    updateSummary();
  }

  [speciesEditor, historyEditor].forEach(form => {
    form.querySelector('[data-species-picker]').append(document.getElementById('speciesPickerTemplate').content.cloneNode(true));
    form.querySelector('[data-cancel]').onclick = () => closeEditor().focus();
    form.addEventListener('submit', event => {
      event.preventDefault();
      editorError('');
      try { saveRecord(form); } catch(err) { editorError(err.message); }
    });
    form.addEventListener('input', () => editorError(''));
  });
  speciesEditor.addEventListener('invalid', event => {
    if (bands.contains(event.target)) distribution.open = true;
  }, true);
  speciesEditor.addEventListener('input', updateBandSummary);
  panel.querySelector('#addWeightBand').onclick = () => {
    const label = addBand();
    updateBandSummary();
    label.focus();
  };
  suggestBands.onclick = () => {
    carpBands.forEach(label => addBand({ label, population: 0 }));
    updateBandSummary();
    bands.querySelector('[name="bandPopulation"]').focus();
  };
  addSpecies.onclick = () => openEditor(speciesEditor, undefined, addSpecies);
  addEvent.onclick = () => openEditor(historyEditor, undefined, addEvent);
  load();
  return { get data() { return data; }, load, finishEditing };
}
