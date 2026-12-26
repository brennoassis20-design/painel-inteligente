// Ajusta as folhas depois que fontes e fotos carregam: nada cortado e nada quase vazio.
// Roda no PDF (vai como texto dentro do HTML) e na prévia do painel. Por isso a função é fechada:
// não usa nada de fora dela.
export function fitPages(doc: Document) {
  const body = doc.body;
  if (body.dataset.fit) return; // arquivo editável salvo pela pessoa já vem ajustado
  // Escondida na tela, a folha mede zero e não dá para ajustar: quem chamou tenta de novo quando ela aparecer.
  if (!doc.querySelector<HTMLElement>(".pg")?.offsetHeight) return;
  body.dataset.fit = "1";
  const mm = 96 / 25.4;
  const all = <T extends HTMLElement>(root: ParentNode, selector: string) => Array.from(root.querySelectorAll<T>(selector));

  // Capa: o cartão fica no pé da folha; título longo diminui e a foto vai até atrás do cartão.
  for (const page of all(doc, ".pg.cover")) {
    const card = page.querySelector<HTMLElement>(".cv");
    const title = card?.querySelector<HTMLElement>(".k");
    const photo = page.querySelector<HTMLElement>(".ph");
    if (!card || !title || !photo) continue;
    let size = 50;
    while (size > 24 && (card.offsetHeight > 118 * mm || title.scrollWidth > title.clientWidth + 1)) {
      size -= 2;
      title.style.fontSize = `${size}pt`;
    }
    photo.style.height = `${card.offsetTop + 14 * mm}px`;
  }

  const limitOf = (page: HTMLElement) => page.getBoundingClientRect().top + (297 - 15) * mm;
  const bottomOf = (inner: HTMLElement) => (inner.lastElementChild as HTMLElement).getBoundingClientRect().bottom;
  const split = Boolean(body.dataset.split);
  const queue = all(doc, ".pg").filter((page) => page.querySelector(".in"));

  for (let at = 0; at < queue.length; at += 1) {
    const page = queue[at];
    const inner = page.querySelector<HTMLElement>(".in")!;
    const band = page.querySelector<HTMLElement>(".band");
    const limit = limitOf(page);
    let zoom = 1;
    const setZoom = (value: number) => {
      zoom = value;
      inner.style.setProperty("zoom", String(value));
    };
    const over = () => bottomOf(inner) > limit;

    if (over() && band) band.style.height = `${46 * mm}px`;
    const floor = split ? 0.92 : 0.6;
    while (over() && zoom > floor) setZoom(zoom - 0.02);

    if (over() && split) {
      // Não coube com letra boa: os últimos blocos continuam numa folha nova.
      setZoom(1);
      const next = page.cloneNode(false) as HTMLElement;
      next.removeAttribute("data-p");
      const nextInner = doc.createElement("div");
      nextInner.className = "in";
      const heading = inner.querySelector("h2")!.cloneNode(true) as HTMLElement;
      heading.style.fontSize = "20pt";
      const tag = doc.createElement("span");
      tag.className = "tag";
      tag.textContent = `${inner.querySelector(".tag")?.textContent || ""} (${body.dataset.more})`;
      nextInner.append(tag, heading);
      next.append(nextInner, page.querySelector(".ft")!.cloneNode(true));
      while (over() && inner.children.length > 3) heading.after(inner.lastElementChild!);
      // A tarefa sozinha deixaria a folha nova vazia: leva mais um bloco junto.
      if (nextInner.children.length === 3 && inner.children.length > 4) heading.after(inner.lastElementChild!);
      page.after(next);
      // Divide por igual: a folha nova não pode ficar quase só com linhas de anotação.
      const used = (root: HTMLElement) => bottomOf(root) - root.getBoundingClientRect().top;
      while (inner.children.length > 4 && used(nextInner) + (inner.lastElementChild as HTMLElement).offsetHeight < used(inner)) heading.after(inner.lastElementChild!);
      queue.splice(at + 1, 0, next);
    }

    // Folha com sobra: letra um pouco maior, foto mais alta e, por fim, espaço para anotar.
    while (!over() && zoom < 1.14) setZoom(zoom + 0.02);
    if (over()) setZoom(zoom - 0.02);
    let left = limit - bottomOf(inner);
    if (band && left > 0) {
      const extra = Math.min(left, 104 * mm - band.offsetHeight);
      band.style.height = `${band.offsetHeight + extra}px`;
      left = limit - bottomOf(inner);
    }
    const rows = all(inner, ".toc > div, .trk > .tr, .cols.c1 .chk");
    if (rows.length > 3 && left > 0) {
      const extra = Math.min(left / rows.length / zoom, 6.5 * mm) / 2;
      for (const row of rows) {
        const style = doc.defaultView!.getComputedStyle(row);
        row.style.paddingTop = `${parseFloat(style.paddingTop) + extra}px`;
        row.style.paddingBottom = `${parseFloat(style.paddingBottom) + extra}px`;
      }
      left = limit - bottomOf(inner);
    }
    if (left > 34 * mm && !inner.querySelector(".toc")) {
      const notes = doc.createElement("div");
      notes.className = "nt";
      const title = doc.createElement("div");
      title.className = "lbl";
      title.textContent = body.dataset.notes || "";
      notes.append(title);
      inner.append(notes);
      const line = () => notes.append(doc.createElement("i"));
      line();
      for (let lines = 1; lines < 40 && !over(); lines += 1) line();
      if (over()) notes.lastElementChild!.remove();
      left = limit - bottomOf(inner);
    }
    // O resto vira respiro igual entre os blocos.
    const blocks = Array.from(inner.children).filter((item) => !item.matches(".tag, h2, .lead")) as HTMLElement[];
    if (blocks.length && left > 0) {
      const gap = Math.min(left / blocks.length / zoom, 7 * mm);
      for (const block of blocks) block.style.marginTop = `${parseFloat(doc.defaultView!.getComputedStyle(block).marginTop) + gap}px`;
    }
  }

  // Folhas novas mudam a numeração.
  all(doc, ".pg").forEach((page, index) => {
    const number = page.querySelector(".ft .no");
    if (number) number.textContent = String(index + 1);
    if (page.dataset.p) {
      const target = doc.querySelector(`.toc [data-to="${page.dataset.p}"]`);
      if (target) target.textContent = String(index + 1);
    }
  });
}
