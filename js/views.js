// Telas principais do planner.
import * as store from './store.js';
import * as T from './tasks.js';
import * as UI from './ui.js';
import { icone, listaTarefas, itemTarefa } from './ui.js';
import { esc, hoje, addDias, parseYmd, ymd, MESES, MESES_CURTOS, DIAS_SEMANA, DIAS_CURTOS, formatarData, formatarDataCurta, diasNoMes, normalizar, pad } from './util.js';

const cab = (titulo, sub = '', extra = '') => `
  <header class="cabecalho">
    <div><h1>${titulo}</h1>${sub ? `<p class="subtitulo">${sub}</p>` : ''}</div>
    ${extra ? `<div class="cabecalho-acoes">${extra}</div>` : ''}
  </header>`;

// =====================================================================
// INÍCIO (painel)
// =====================================================================
export function inicio(el) {
  const h = hoje();
  const s = T.estatisticas(h);
  const d = parseYmd(h);
  const hora = new Date().getHours();
  const saud = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  const tarefasHoje = s.hoje.filter(t => !t.transferidaDe || T.concluida(t));
  const abertasHoje = tarefasHoje.filter(t => !T.concluida(t));
  const feitasHoje = tarefasHoje.filter(T.concluida);
  const totalHoje = s.hoje.length;
  const feitasHojeN = s.hoje.filter(T.concluida).length;
  const dia = UI.diaDe(h);
  const importantes = store.all('notes').filter(n => n.important);

  const cards = [
    { k: 'hoje', rot: 'Tarefas de hoje', v: totalHoje, sub: `${feitasHojeN} concluída(s)`, link: `#tarefas?data=${h}`, cls: 'c-rosa' },
    { k: 'concl', rot: 'Concluídas no mês', v: s.concluidasMes, sub: `${s.concluidasTotal} no total`, link: `#historico`, cls: 'c-verde' },
    { k: 'pend', rot: 'Pendentes', v: s.pendentes, sub: 'incluem atrasadas', link: '#tarefas?status=pendentes', cls: 'c-pendente' },
    { k: 'urg', rot: 'Urgentes', v: s.urgentes, sub: 'em aberto', link: '#tarefas?status=urgentes', cls: 'c-urgente' },
    { k: 'atr', rot: 'Atrasadas', v: s.atrasadas, sub: 'data ou prazo vencido', link: '#tarefas?status=atrasadas', cls: 'c-atencao' },
    { k: 'mes', rot: `Total de ${MESES[d.getMonth()].toLowerCase()}`, v: s.totalMes, sub: `${s.percentualMes}% concluído`, link: `#tarefas?mes=${h.slice(0, 7)}`, cls: 'c-lilas' },
  ];

  // semana atual (domingo a sábado)
  const inicioSem = addDias(h, -d.getDay());
  const semana = Array.from({ length: 7 }, (_, i) => {
    const dt = addDias(inicioSem, i);
    const lista = T.todas().filter(t => t.date === dt);
    return { dt, total: lista.length, feitas: lista.filter(T.concluida).length };
  });
  const maxSem = Math.max(1, ...semana.map(x => x.total));

  const circ = 2 * Math.PI * 42;
  const pct = s.percentualMes;

  el.innerHTML = `
    ${cab(`${saud} <span class="flor">${icone('flor')}</span>`, `${DIAS_SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()].toLowerCase()} de ${d.getFullYear()}`)}

    <form class="adicionar-rapido" id="addRapido">
      <input id="addRapidoTxt" placeholder="Adicionar tarefa para hoje…" autocomplete="off" aria-label="Nova tarefa para hoje" maxlength="200">
      <button class="btn btn-primario" type="submit" aria-label="Adicionar">${icone('mais')}</button>
    </form>

    ${dia && (dia.label || dia.note) ? `<div class="faixa-dia">${icone('flor')}<div><strong>${esc(dia.label || 'Hoje')}</strong>${dia.note ? `<p>${esc(dia.note)}</p>` : ''}</div></div>` : ''}

    ${s.transferidas.length ? `
    <section class="cartao destaque-pendente">
      <h2 class="titulo-secao">${icone('repetir')} Pendências transferidas <span class="contador">${s.transferidas.length}</span></h2>
      ${listaTarefas(s.transferidas)}
    </section>` : ''}

    <section class="grade-indicadores">
      ${cards.map(c => `<a class="indicador ${c.cls}" href="${c.link}"><span class="ind-rot">${c.rot}</span><span class="ind-valor">${c.v}</span><span class="ind-sub">${esc(c.sub)}</span></a>`).join('')}
    </section>

    <div class="colunas">
      <section class="cartao">
        <h2 class="titulo-secao">${icone('tarefas')} Tarefas de hoje <a class="link-sec" href="#tarefas?data=${h}">ver todas</a></h2>
        ${listaTarefas(abertasHoje, { vazio: totalHoje ? 'Tudo feito por hoje! ✿' : 'Nenhuma tarefa para hoje. Use o campo acima ou o botão + para adicionar.' })}
        ${feitasHoje.length ? `<details class="feitas"><summary>${feitasHoje.length} concluída(s) hoje</summary>${listaTarefas(feitasHoje)}</details>` : ''}
      </section>

      <section class="cartao">
        <h2 class="titulo-secao">${icone('grade')} Progresso do mês</h2>
        <div class="progresso">
          <svg viewBox="0 0 100 100" class="anel" role="img" aria-label="${pct}% concluído">
            <circle cx="50" cy="50" r="42" class="anel-fundo"/>
            <circle cx="50" cy="50" r="42" class="anel-valor" stroke-dasharray="${circ}" stroke-dashoffset="${circ * (1 - pct / 100)}"/>
            <text x="50" y="49" class="anel-pct">${pct}%</text>
            <text x="50" y="63" class="anel-rot">concluído</text>
          </svg>
          <ul class="barras-status">
            ${s.porStatus.map(({ s: st, n }) => `<li><a href="#tarefas?status=${st}&mes=${h.slice(0, 7)}"><span class="bs-nome">${T.STATUS[st].nome}</span><span class="bs-barra"><i class="bg-${st}" style="width:${s.totalMes ? (n / s.totalMes) * 100 : 0}%"></i></span><span class="bs-n">${n}</span></a></li>`).join('')}
          </ul>
        </div>
        <h3 class="titulo-mini">Esta semana</h3>
        <div class="grafico-semana">
          ${semana.map(x => `<a href="#calendario?dia=${x.dt}" class="gs-col ${x.dt === h ? 'gs-hoje' : ''}" title="${x.feitas}/${x.total}">
            <span class="gs-barra"><i class="gs-total" style="height:${(x.total / maxSem) * 100}%"></i><i class="gs-feitas" style="height:${(x.feitas / maxSem) * 100}%"></i></span>
            <span class="gs-dia">${DIAS_CURTOS[parseYmd(x.dt).getDay()]}</span></a>`).join('')}
        </div>
        <p class="legenda"><i class="lg-total"></i>planejadas <i class="lg-feitas"></i>concluídas</p>
      </section>
    </div>

    <div class="colunas">
      <section class="cartao">
        <h2 class="titulo-secao">${icone('calendario')} Próximos compromissos <a class="link-sec" href="#calendario">calendário</a></h2>
        ${listaTarefas(s.proximos, { mostrarData: true, vazio: 'Nada agendado para as próximas duas semanas.' })}
      </section>
      <section class="cartao">
        <h2 class="titulo-secao">${icone('alfinete')} Observações importantes <a class="link-sec" href="#anotacoes">anotações</a></h2>
        ${importantes.length ? `<ul class="obs-lista">${importantes.slice(0, 4).map(n => `<li><button data-nota="${esc(n.id)}"><strong>${esc(n.title || 'Sem título')}</strong><span>${esc(n.body.slice(0, 140))}</span></button></li>`).join('')}</ul>`
          : '<p class="vazio">Marque uma anotação como "importante" para vê-la aqui.</p>'}
      </section>
    </div>`;

  el.querySelector('#addRapido').onsubmit = e => {
    e.preventDefault();
    const inp = el.querySelector('#addRapidoTxt');
    const titulo = inp.value.trim();
    if (!titulo) { UI.formularioTarefa(null, { date: h }); return; }
    T.salvar(T.novaTarefa({ title: titulo, date: h }));
    inp.value = '';
    UI.aviso('Tarefa adicionada para hoje ✿', { tipo: 'sucesso' });
    setTimeout(() => document.getElementById('addRapidoTxt')?.focus(), 50);
  };
  el.querySelectorAll('[data-nota]').forEach(b => b.onclick = () => UI.formularioNota(store.get('notes', b.dataset.nota)));
}

// =====================================================================
// MEU PLANNER (12 meses, dias personalizáveis)
// =====================================================================
const estPlanner = { ano: new Date().getFullYear(), mes: new Date().getMonth(), mesInteiro: false };

export function planner(el, params) {
  if (params.mes) { const [a, m] = params.mes.split('-').map(Number); estPlanner.ano = a; estPlanner.mes = m - 1; }
  const { ano, mes } = estPlanner;
  const prefixo = `${ano}-${pad(mes + 1)}`;
  const h = hoje();

  const tarefasMes = T.todas().filter(t => (t.date || '').startsWith(prefixo));
  const diasCustom = store.all('days').filter(d => d.date.startsWith(prefixo));
  const datas = new Set([...tarefasMes.map(t => t.date), ...diasCustom.map(d => d.date)]);
  if (estPlanner.mesInteiro) for (let i = 1; i <= diasNoMes(ano, mes); i++) datas.add(`${prefixo}-${pad(i)}`);
  const ordenadas = [...datas].sort();
  const feitas = tarefasMes.filter(T.concluida).length;

  const contMes = m => T.todas().filter(t => (t.date || '').startsWith(`${ano}-${pad(m + 1)}`) && !T.concluida(t)).length;

  el.innerHTML = `
    ${cab('Meu planner', `${MESES[mes]} de ${ano} · ${tarefasMes.length} tarefa(s), ${feitas} concluída(s)`,
      `<button class="btn btn-suave" id="addDia">${icone('data')}<span>Adicionar data</span></button>`)}

    <div class="seletor-ano">
      <button class="btn-icone" data-ano="-1" aria-label="Ano anterior">${icone('esq')}</button>
      <strong>${ano}</strong>
      <button class="btn-icone" data-ano="1" aria-label="Próximo ano">${icone('dir')}</button>
    </div>
    <nav class="abas-meses" aria-label="Meses">
      ${MESES.map((n, i) => { const c = contMes(i); return `<button class="aba-mes ${i === mes ? 'ativa' : ''}" data-mes="${i}"><span>${MESES_CURTOS[i]}</span>${c ? `<i>${c}</i>` : ''}</button>`; }).join('')}
    </nav>

    <div class="barra-planner">
      <div class="alternar">
        <button class="${!estPlanner.mesInteiro ? 'ativo' : ''}" data-modo="0">Dias com tarefas</button>
        <button class="${estPlanner.mesInteiro ? 'ativo' : ''}" data-modo="1">Mês inteiro</button>
      </div>
      <label class="ir-dia">${icone('busca')}<input type="date" id="irDia" aria-label="Selecionar um dia" min="${prefixo}-01" max="${prefixo}-${pad(diasNoMes(ano, mes))}"></label>
    </div>

    <div class="dias-planner">
      ${ordenadas.length ? ordenadas.map(dt => blocoDia(dt, h)).join('') : `
        <div class="vazio-grande">${icone('planner')}<p>Nenhuma tarefa ou data em ${MESES[mes].toLowerCase()}.</p>
        <div class="botoes-vazio"><button class="btn btn-primario" id="addTarefaMes">${icone('mais')} Nova tarefa</button><button class="btn btn-suave" data-modo="1">Ver mês inteiro</button></div></div>`}
    </div>`;

  el.querySelectorAll('[data-ano]').forEach(b => b.onclick = () => { estPlanner.ano += Number(b.dataset.ano); planner(el, {}); });
  el.querySelectorAll('[data-mes]').forEach(b => b.onclick = () => { estPlanner.mes = Number(b.dataset.mes); planner(el, {}); window.scrollTo({ top: 0 }); });
  el.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => { estPlanner.mesInteiro = b.dataset.modo === '1'; planner(el, {}); });
  el.querySelector('#addDia').onclick = () => UI.formularioDia(prefixo === h.slice(0, 7) ? h : `${prefixo}-01`, null);
  el.querySelector('#addTarefaMes')?.addEventListener('click', () => UI.formularioTarefa(null, { date: prefixo === h.slice(0, 7) ? h : `${prefixo}-01` }));
  el.querySelector('#irDia').onchange = e => {
    const v = e.target.value; if (!v) return;
    let alvo = document.getElementById('dia-' + v);
    if (!alvo) { estPlanner.mesInteiro = true; planner(el, {}); alvo = document.getElementById('dia-' + v); }
    alvo?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    alvo?.classList.add('piscar'); setTimeout(() => alvo?.classList.remove('piscar'), 1500);
  };
  el.querySelectorAll('[data-dia-acao]').forEach(b => b.onclick = () => {
    const dt = b.closest('[data-data]').dataset.data;
    const a = b.dataset.diaAcao;
    if (a === 'tarefa') UI.formularioTarefa(null, { date: dt });
    else if (a === 'editar') UI.formularioDia(dt);
    else if (a === 'excluir') UI.excluirDia(dt);
  });
  const ativa = el.querySelector('.aba-mes.ativa');
  ativa?.scrollIntoView({ inline: 'center', block: 'nearest' });
}

function blocoDia(dt, h) {
  const d = parseYmd(dt);
  const dia = UI.diaDe(dt);
  const lista = T.doDia(dt);
  const fim = [0, 6].includes(d.getDay());
  return `
  <section class="dia-bloco ${dt === h ? 'dia-hoje' : ''} ${dt < h ? 'dia-passado' : ''} ${fim ? 'fim-semana' : ''}" id="dia-${dt}" data-data="${dt}">
    <header class="dia-topo">
      <div class="dia-num"><strong>${d.getDate()}</strong><span>${DIAS_SEMANA[d.getDay()].slice(0, 3)}</span></div>
      <div class="dia-info">
        <h3>${dt === h ? 'Hoje · ' : ''}${esc(dia?.label || DIAS_SEMANA[d.getDay()])}</h3>
        ${dia?.note ? `<p>${esc(dia.note)}</p>` : ''}
      </div>
      <div class="dia-acoes">
        <button class="btn-icone mini" data-dia-acao="tarefa" aria-label="Adicionar tarefa neste dia">${icone('mais')}</button>
        <button class="btn-icone mini" data-dia-acao="editar" aria-label="Editar dia">${icone('editar')}</button>
        ${dia || lista.length ? `<button class="btn-icone mini" data-dia-acao="excluir" aria-label="Excluir dia">${icone('lixo')}</button>` : ''}
      </div>
    </header>
    ${listaTarefas(lista, { vazio: false })}
  </section>`;
}

// =====================================================================
// CALENDÁRIO
// =====================================================================
const estCal = { ano: new Date().getFullYear(), mes: new Date().getMonth(), sel: hoje() };

export function calendario(el, params) {
  if (params.dia) { estCal.sel = params.dia; const d = parseYmd(params.dia); estCal.ano = d.getFullYear(); estCal.mes = d.getMonth(); }
  const { ano, mes } = estCal;
  const h = hoje();
  const primeiro = new Date(ano, mes, 1).getDay();
  const total = diasNoMes(ano, mes);
  const porDia = {};
  for (const t of T.todas()) if (t.date) (porDia[t.date] ||= []).push(t);
  const custom = new Set(store.all('days').filter(d => d.label || d.note).map(d => d.date));

  const celulas = [];
  for (let i = 0; i < primeiro; i++) celulas.push('<div class="cal-cel vazia"></div>');
  for (let n = 1; n <= total; n++) {
    const dt = `${ano}-${pad(mes + 1)}-${pad(n)}`;
    const lista = porDia[dt] || [];
    const pontos = lista.slice(0, 4).map(t => `<i class="ponto p-${T.concluida(t) ? 'concluida' : t.status === 'urgente' ? 'urgente' : t.priority}"></i>`).join('');
    const abertas = lista.filter(t => !T.concluida(t)).length;
    celulas.push(`<button class="cal-cel ${dt === h ? 'hoje' : ''} ${dt === estCal.sel ? 'sel' : ''} ${custom.has(dt) ? 'marcado' : ''} ${lista.some(t => T.atrasada(t)) ? 'com-atraso' : ''}" data-dt="${dt}" aria-label="${n} de ${MESES[mes]}, ${lista.length} tarefa(s)">
      <span class="cal-n">${n}</span><span class="cal-pontos">${pontos}</span>${abertas > 4 ? `<span class="cal-mais">+${abertas - 4}</span>` : ''}</button>`);
  }

  const selLista = T.doDia(estCal.sel);
  const selDia = UI.diaDe(estCal.sel);
  const selD = parseYmd(estCal.sel);

  el.innerHTML = `
    ${cab('Calendário', 'Toque em um dia para ver e adicionar tarefas')}
    <div class="cal-layout">
      <section class="cartao calendario">
        <div class="cal-nav">
          <button class="btn-icone" data-nav="-1" aria-label="Mês anterior">${icone('esq')}</button>
          <h2>${MESES[mes]} <span>${ano}</span></h2>
          <button class="btn-icone" data-nav="1" aria-label="Próximo mês">${icone('dir')}</button>
        </div>
        <button class="chip-btn btn-hoje" data-hoje>Hoje</button>
        <div class="cal-semana">${DIAS_CURTOS.map(d => `<span>${d}</span>`).join('')}</div>
        <div class="cal-grade">${celulas.join('')}</div>
        <div class="legenda-prio">
          <span><i class="ponto p-urgente"></i>Urgente</span><span><i class="ponto p-alta"></i>Alta</span>
          <span><i class="ponto p-atencao"></i>Atenção</span><span><i class="ponto p-normal"></i>Normal</span><span><i class="ponto p-concluida"></i>Concluída</span>
        </div>
      </section>

      <section class="cartao cal-dia">
        <h2 class="titulo-secao">${DIAS_SEMANA[selD.getDay()]}, ${selD.getDate()} de ${MESES[selD.getMonth()].toLowerCase()}
          <span class="acoes-inline">
            <button class="btn-icone mini" id="calEditDia" aria-label="Personalizar dia">${icone('editar')}</button>
            <button class="btn btn-primario btn-pequeno" id="calAdd">${icone('mais')}<span>Tarefa</span></button>
          </span></h2>
        ${selDia?.label || selDia?.note ? `<div class="faixa-dia">${icone('flor')}<div><strong>${esc(selDia.label || '')}</strong>${selDia.note ? `<p>${esc(selDia.note)}</p>` : ''}</div></div>` : ''}
        ${listaTarefas(selLista, { vazio: 'Nenhuma tarefa neste dia.' })}
      </section>
    </div>`;

  el.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => {
    const d = new Date(estCal.ano, estCal.mes + Number(b.dataset.nav), 1);
    estCal.ano = d.getFullYear(); estCal.mes = d.getMonth();
    calendario(el, {});
  });
  el.querySelector('[data-hoje]').onclick = () => { const d = new Date(); estCal.ano = d.getFullYear(); estCal.mes = d.getMonth(); estCal.sel = hoje(); calendario(el, {}); };
  el.querySelectorAll('[data-dt]').forEach(b => b.onclick = () => {
    estCal.sel = b.dataset.dt; calendario(el, {});
    if (innerWidth < 900) el.querySelector('.cal-dia')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  el.querySelector('#calAdd').onclick = () => UI.formularioTarefa(null, { date: estCal.sel });
  el.querySelector('#calEditDia').onclick = () => UI.formularioDia(estCal.sel);
}

// =====================================================================
// TAREFAS (busca, filtros, reorganização)
// =====================================================================
const estTar = { busca: '', status: 'abertas', prioridade: '', categoria: '', mes: '', data: '', reorganizar: false, filtrosAbertos: false };
const RAPIDOS = [['abertas', 'Em aberto'], ['', 'Todas'], ['atrasadas', 'Atrasadas'], ['urgentes', 'Urgentes'], ['pendentes', 'Pendentes'], ['em_andamento', 'Em andamento'], ['importante', 'Importantes'], ['recorrentes', 'Recorrentes'], ['comlembrete', 'Com lembrete'], ['concluida', 'Concluídas']];

export function tarefas(el, params) {
  if (Object.keys(params).length) {
    Object.assign(estTar, { busca: '', status: '', prioridade: '', categoria: '', mes: '', data: '' }, params);
    if (params.mes || params.data || params.prioridade || params.categoria) estTar.filtrosAbertos = true;
    history.replaceState(history.state, '', '#tarefas');
  }
  const filtro = { busca: estTar.busca, status: estTar.status, prioridade: estTar.prioridade, categoria: estTar.categoria, mes: estTar.mes, data: estTar.data };
  const lista = T.ordenar(T.filtrar(T.todas(), filtro));
  const grupos = new Map();
  for (const t of lista) {
    const k = t.date || 'sem-data';
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(t);
  }
  const ativos = [estTar.prioridade, estTar.categoria, estTar.mes, estTar.data].filter(Boolean).length;
  const cats = T.categorias();

  el.innerHTML = `
    ${cab('Tarefas', `${lista.length} tarefa(s) encontrada(s)`,
      `<button class="btn btn-suave ${estTar.reorganizar ? 'ativo' : ''}" id="btReorg" aria-pressed="${estTar.reorganizar}">${icone('repetir')}<span>${estTar.reorganizar ? 'Concluir organização' : 'Reorganizar'}</span></button>`)}
    <div class="busca">
      ${icone('busca')}
      <input id="buscaTar" type="search" placeholder="Buscar por nome, observação ou categoria" value="${esc(estTar.busca)}" aria-label="Buscar tarefas">
      <button class="btn-icone ${ativos ? 'com-badge' : ''}" id="btFiltros" aria-label="Filtros" data-badge="${ativos}">${icone('filtro')}</button>
    </div>
    <div class="chips-rapidos" role="tablist">
      ${RAPIDOS.map(([v, n]) => `<button class="chip-btn ${estTar.status === v ? 'ativo' : ''}" data-st="${v}">${n}</button>`).join('')}
    </div>
    <div class="painel-filtros" ${estTar.filtrosAbertos ? '' : 'hidden'}>
      <div class="campo"><label for="fMes">Mês</label><input type="month" id="fMes" value="${esc(estTar.mes)}"></div>
      <div class="campo"><label for="fData">Data</label><input type="date" id="fData" value="${esc(estTar.data)}"></div>
      <div class="campo"><label for="fPrio">Prioridade</label><select id="fPrio"><option value="">Todas</option>${Object.entries(T.PRIORIDADES).map(([k, v]) => `<option value="${k}" ${estTar.prioridade === k ? 'selected' : ''}>${v.nome}</option>`).join('')}</select></div>
      <div class="campo"><label for="fStatus">Status</label><select id="fStatus"><option value="">Todos</option>${Object.entries(T.STATUS).map(([k, v]) => `<option value="${k}" ${estTar.status === k ? 'selected' : ''}>${v.nome}</option>`).join('')}</select></div>
      <div class="campo"><label for="fCat">Categoria</label><select id="fCat"><option value="">Todas</option>${cats.map(c => `<option value="${esc(c.id)}" ${estTar.categoria === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></div>
      <button class="btn btn-suave" id="limparFiltros">Limpar filtros</button>
    </div>
    ${estTar.reorganizar ? '<p class="dica-faixa">Use as setas para mudar a ordem das tarefas dentro de cada dia.</p>' : ''}
    <div class="grupos-tarefas">
      ${lista.length ? [...grupos.entries()].map(([k, ts]) => `
        <section class="grupo">
          <h3 class="grupo-titulo ${k !== 'sem-data' && k < hoje() ? 'passado' : ''}">${k === 'sem-data' ? 'Sem data' : `${formatarData(k, { comSemana: true })}`}<span>${ts.length}</span></h3>
          ${listaTarefas(ts, { reorganizar: estTar.reorganizar })}
        </section>`).join('')
      : `<div class="vazio-grande">${icone('tarefas')}<p>${T.todas().length ? 'Nenhuma tarefa com esses filtros.' : 'Você ainda não tem tarefas. Toque no botão + para criar a primeira.'}</p></div>`}
    </div>`;

  const rerender = () => tarefas(el, {});
  const busca = el.querySelector('#buscaTar');
  let t0;
  busca.oninput = () => { clearTimeout(t0); t0 = setTimeout(() => { estTar.busca = busca.value; const pos = busca.selectionStart; rerender(); const b = el.querySelector('#buscaTar'); b.focus(); b.setSelectionRange(pos, pos); }, 250); };
  el.querySelector('#btFiltros').onclick = () => { estTar.filtrosAbertos = !estTar.filtrosAbertos; rerender(); };
  el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { estTar.status = b.dataset.st; rerender(); });
  el.querySelector('#fMes').onchange = e => { estTar.mes = e.target.value; rerender(); };
  el.querySelector('#fData').onchange = e => { estTar.data = e.target.value; rerender(); };
  el.querySelector('#fPrio').onchange = e => { estTar.prioridade = e.target.value; rerender(); };
  el.querySelector('#fStatus').onchange = e => { estTar.status = e.target.value; rerender(); };
  el.querySelector('#fCat').onchange = e => { estTar.categoria = e.target.value; rerender(); };
  el.querySelector('#limparFiltros').onclick = () => { Object.assign(estTar, { busca: '', status: 'abertas', prioridade: '', categoria: '', mes: '', data: '' }); rerender(); };
  el.querySelector('#btReorg').onclick = () => { estTar.reorganizar = !estTar.reorganizar; rerender(); };
}

// =====================================================================
// PENDÊNCIAS
// =====================================================================
export function pendencias(el) {
  const h = hoje();
  const abertas = T.todas().filter(t => !T.concluida(t));
  const usados = new Set();
  const pega = fn => T.ordenar(abertas.filter(t => !usados.has(t.id) && fn(t))).map(t => (usados.add(t.id), t));
  const secoes = [
    { id: 'atrasadas', titulo: 'Atrasadas', ic: 'relogio', cls: 'sec-atrasada', lista: pega(t => T.atrasada(t, h)) },
    { id: 'urgentes', titulo: 'Urgentes', ic: 'pendencias', cls: 'sec-urgente', lista: pega(t => t.status === 'urgente' || t.priority === 'urgente') },
    { id: 'pendentes', titulo: 'Pendentes', ic: 'bandeira', cls: 'sec-pendente', lista: pega(t => t.status === 'pendente') },
    { id: 'importantes', titulo: 'Importantes e alta prioridade', ic: 'alfinete', cls: 'sec-importante', lista: pega(t => t.status === 'importante' || t.priority === 'alta') },
    { id: 'andamento', titulo: 'Em andamento', ic: 'repetir', cls: 'sec-andamento', lista: pega(t => t.status === 'em_andamento') },
    { id: 'semdata', titulo: 'Sem data definida', ic: 'data', cls: '', lista: pega(t => !t.date) },
  ];
  const total = secoes.reduce((n, s) => n + s.lista.length, 0);
  el.innerHTML = `
    ${cab('Pendências', total ? `${total} item(ns) pedindo atenção` : 'Nada pendente. Que tranquilidade! ✿')}
    <nav class="resumo-pend">${secoes.map(s => `<a href="#" data-ir="${s.id}" class="rp ${s.cls}"><strong>${s.lista.length}</strong><span>${s.titulo}</span></a>`).join('')}</nav>
    ${secoes.filter(s => s.lista.length).map(s => `
      <section class="cartao ${s.cls}" id="sec-${s.id}">
        <h2 class="titulo-secao">${icone(s.ic)} ${s.titulo} <span class="contador">${s.lista.length}</span></h2>
        ${listaTarefas(s.lista, { mostrarData: true })}
      </section>`).join('')}
    ${total ? '' : `<div class="vazio-grande">${icone('flor')}<p>Nenhuma pendência, tarefa atrasada ou urgente.</p></div>`}`;
  el.querySelectorAll('[data-ir]').forEach(a => a.onclick = e => { e.preventDefault(); document.getElementById('sec-' + a.dataset.ir)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}

// =====================================================================
// ANOTAÇÕES
// =====================================================================
let buscaNotas = '';
export function anotacoes(el) {
  const q = normalizar(buscaNotas);
  const notas = store.all('notes').filter(n => !q || normalizar(n.title + ' ' + n.body).includes(q))
    .sort((a, b) => (b.important - a.important) || b.updatedAt - a.updatedAt);
  const fixadas = notas.filter(n => n.important);
  const demais = notas.filter(n => !n.important);
  const card = n => `<button class="nota ${n.important ? 'nota-imp' : ''}" data-nota="${esc(n.id)}">
      ${n.important ? `<span class="nota-pin">${icone('alfinete')}</span>` : ''}
      ${n.title ? `<strong>${esc(n.title)}</strong>` : ''}
      <span class="nota-txt">${esc(n.body)}</span>
      <small>${new Date(n.updatedAt).toLocaleDateString('pt-BR')}</small></button>`;
  el.innerHTML = `
    ${cab('Anotações', 'Anotações gerais e observações importantes',
      `<button class="btn btn-primario" id="novaNota">${icone('mais')}<span>Nova anotação</span></button>`)}
    <div class="busca">${icone('busca')}<input id="buscaNota" type="search" placeholder="Buscar nas anotações" value="${esc(buscaNotas)}" aria-label="Buscar anotações"></div>
    ${fixadas.length ? `<h2 class="titulo-secao">${icone('alfinete')} Observações importantes</h2><div class="grade-notas">${fixadas.map(card).join('')}</div>` : ''}
    ${demais.length ? `${fixadas.length ? `<h2 class="titulo-secao">${icone('anotacoes')} Outras anotações</h2>` : ''}<div class="grade-notas">${demais.map(card).join('')}</div>` : ''}
    ${notas.length ? '' : `<div class="vazio-grande">${icone('anotacoes')}<p>${q ? 'Nenhuma anotação encontrada.' : 'Nenhuma anotação ainda.'}</p></div>`}`;
  el.querySelector('#novaNota').onclick = () => UI.formularioNota(null);
  el.querySelectorAll('[data-nota]').forEach(b => b.onclick = () => UI.formularioNota(store.get('notes', b.dataset.nota)));
  const inp = el.querySelector('#buscaNota');
  let t0;
  inp.oninput = () => { clearTimeout(t0); t0 = setTimeout(() => { buscaNotas = inp.value; const p = inp.selectionStart; anotacoes(el); const n = el.querySelector('#buscaNota'); n.focus(); n.setSelectionRange(p, p); }, 250); };
}

// =====================================================================
// HISTÓRICO
// =====================================================================
const estHist = { busca: '', mes: '' };
export function historico(el) {
  const q = normalizar(estHist.busca);
  const feitas = T.todas().filter(T.concluida)
    .filter(t => !q || normalizar(t.title + ' ' + t.notes).includes(q))
    .filter(t => !estHist.mes || (t.completedAt ? ymd(new Date(t.completedAt)) : t.date || '').startsWith(estHist.mes))
    .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));
  const grupos = new Map();
  for (const t of feitas) {
    const k = t.completedAt ? ymd(new Date(t.completedAt)) : (t.date || 'sem-data');
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(t);
  }
  el.innerHTML = `
    ${cab('Histórico', `${feitas.length} tarefa(s) concluída(s)`)}
    <div class="busca">${icone('busca')}<input id="buscaHist" type="search" placeholder="Buscar no histórico" value="${esc(estHist.busca)}" aria-label="Buscar no histórico">
      <input type="month" id="mesHist" value="${esc(estHist.mes)}" aria-label="Filtrar por mês" class="mes-compacto"></div>
    <p class="dica-faixa">Desmarque o checkbox para reabrir uma tarefa.</p>
    ${feitas.length ? [...grupos.entries()].map(([k, ts]) => `
      <section class="grupo"><h3 class="grupo-titulo">Concluídas ${k === 'sem-data' ? 'sem data' : formatarData(k, { comSemana: true }).replace(/^(Hoje|Ontem)$/, m => m.toLowerCase())}<span>${ts.length}</span></h3>
      ${listaTarefas(ts, { mostrarData: true })}</section>`).join('')
    : `<div class="vazio-grande">${icone('historico')}<p>Quando você concluir tarefas, elas aparecerão aqui.</p></div>`}`;
  const inp = el.querySelector('#buscaHist');
  let t0;
  inp.oninput = () => { clearTimeout(t0); t0 = setTimeout(() => { estHist.busca = inp.value; const p = inp.selectionStart; historico(el); const n = el.querySelector('#buscaHist'); n.focus(); n.setSelectionRange(p, p); }, 250); };
  el.querySelector('#mesHist').onchange = e => { estHist.mes = e.target.value; historico(el); };
}
