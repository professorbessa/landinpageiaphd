(function () {
  var seletor = [
    ".cine-card",
    ".cine-nucleus",
    ".cine-front",
    ".cine-product",
    ".cine-pillar-split article",
    ".cine-neg-sols article",
    ".cine-neg-sols > a",
    ".cine-neg-steps li",
    ".cine-met-es li",
    ".cine-lab-caps li",
    ".cine-cases article",
    ".cine-end-paths article",
    ".cine-soft-layer",
    ".pl-trio article",
    ".pl-talk",
    ".pl-diff",
    ".pl-event",
    ".pf-step",
    ".pf-move"
  ].join(",");
  if (!document.querySelector(seletor)) return;

  var menu = document.createElement("div");
  menu.className = "cine-copy-menu";
  menu.hidden = true;
  menu.setAttribute("role", "menu");
  menu.innerHTML = '<button type="button" role="menuitem">Copiar imagem do cartão</button>';
  document.body.appendChild(menu);

  var aviso = document.createElement("p");
  aviso.className = "cine-copy-toast";
  aviso.hidden = true;
  aviso.setAttribute("role", "status");
  document.body.appendChild(aviso);

  var alvo = null;
  var timer = 0;

  function fechar() {
    menu.hidden = true;
    alvo = null;
  }

  function mostrar(texto) {
    aviso.textContent = texto;
    aviso.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(function () { aviso.hidden = true; }, 2600);
  }

  function nome(card) {
    var titulo = card.querySelector("h3, h4, h2");
    var base = titulo ? titulo.textContent.trim().toLowerCase() : "cartao";
    return base.replace(/\s+/g, "-") + ".png";
  }

  function baixar(blob, card) {
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = nome(card);
    link.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  document.addEventListener("contextmenu", function (event) {
    if (menu.contains(event.target)) return;
    var card = event.target.closest(seletor);
    if (!card) return;
    event.preventDefault();
    alvo = card;
    menu.hidden = false;
    var largura = menu.offsetWidth;
    var altura = menu.offsetHeight;
    var x = Math.max(8, Math.min(event.clientX, window.innerWidth - largura - 8));
    var y = Math.max(8, Math.min(event.clientY, window.innerHeight - altura - 8));
    menu.style.left = x + "px";
    menu.style.top = y + "px";
  });

  document.addEventListener("mousedown", function (event) {
    if (menu.hidden || menu.contains(event.target)) return;
    fechar();
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") fechar();
  });

  window.addEventListener("scroll", fechar, true);

  menu.querySelector("button").addEventListener("click", function () {
    var card = alvo;
    fechar();
    if (!card) return;
    var promessa = rasterizar(card);
    if (!navigator.clipboard || typeof ClipboardItem === "undefined") {
      promessa.then(function (blob) {
        baixar(blob, card);
        mostrar("A imagem foi baixada.");
      }).catch(function () {
        mostrar("Não foi possível copiar a imagem.");
      });
      return;
    }
    navigator.clipboard.write([
      new ClipboardItem({ "image/png": promessa })
    ]).then(function () {
      mostrar("Imagem copiada.");
    }).catch(function () {
      promessa.then(function (blob) {
        baixar(blob, card);
        mostrar("Não foi possível copiar. A imagem foi baixada.");
      }).catch(function () {
        mostrar("Não foi possível copiar a imagem.");
      });
    });
  });

  function rasterizar(card) {
    var imagens = Array.prototype.map.call(card.querySelectorAll("img"), function (img) {
      return img.decode ? img.decode().catch(function () {}) : Promise.resolve();
    });
    return Promise.all(imagens).then(function () {
      return document.fonts.ready;
    }).then(function () {
      return new Promise(function (resolve) { requestAnimationFrame(resolve); });
    }).then(function () {
      return desenhar(card);
    });
  }

  function desenhar(card) {
    var escala = 2;
    var largura = card.offsetWidth;
    var altura = card.offsetHeight;
    var tela = document.createElement("canvas");
    tela.width = Math.round(largura * escala);
    tela.height = Math.round(altura * escala);
    var ctx = tela.getContext("2d");
    ctx.scale(escala, escala);
    ctx.fillStyle = fundoOpaco(card);
    ctx.fillRect(0, 0, largura, altura);
    var estilo = getComputedStyle(card);
    var curva = Math.min(parseFloat(estilo.borderTopLeftRadius) || 0, largura / 2, altura / 2);
    trilha(ctx, 0, 0, largura, altura, curva);
    ctx.save();
    ctx.clip();
    pintarFundo(ctx, estilo, 0, 0, largura, altura);
    var base = card.getBoundingClientRect();
    Array.prototype.forEach.call(card.childNodes, function (no) {
      pintarNo(ctx, no, card, base);
    });
    ctx.restore();
    var borda = parseFloat(estilo.borderTopWidth) || 0;
    if (borda) {
      trilha(ctx, borda / 2, borda / 2, largura - borda, altura - borda, curva);
      ctx.strokeStyle = estilo.borderTopColor;
      ctx.lineWidth = borda;
      ctx.stroke();
    }
    return blobDe(tela);
  }

  function pintarNo(ctx, no, origem, base) {
    if (no.nodeType === 3) {
      pintarTexto(ctx, no, origem, base);
      return;
    }
    if (no.nodeType !== 1 || no.tagName === "SCRIPT" || no.tagName === "STYLE") return;
    var estilo = getComputedStyle(no);
    if (estilo.display === "none" || estilo.visibility === "hidden") return;
    var caixa = no.getBoundingClientRect();
    var x = caixa.left - base.left;
    var y = caixa.top - base.top;
    var curva = Math.min(parseFloat(estilo.borderTopLeftRadius) || 0, caixa.width / 2, caixa.height / 2);
    var temCaixa = fundoVisivel(estilo) || (parseFloat(estilo.borderTopWidth) || 0) > 0;
    if (temCaixa) {
      trilha(ctx, x, y, caixa.width, caixa.height, curva);
      pintarFundo(ctx, estilo, x, y, caixa.width, caixa.height);
      var borda = parseFloat(estilo.borderTopWidth) || 0;
      if (borda) {
        ctx.strokeStyle = estilo.borderTopColor;
        ctx.lineWidth = borda;
        ctx.stroke();
      }
    }
    if (no.tagName === "IMG") {
      pintarImagem(ctx, no, base);
      return;
    }
    if (no.tagName === "LI") pintarMarcador(ctx, no, base);
    Array.prototype.forEach.call(no.childNodes, function (filho) {
      pintarNo(ctx, filho, no, base);
    });
  }

  function pintarMarcador(ctx, el, base) {
    var antes = getComputedStyle(el, "::before");
    if (!antes || antes.content === "none" || antes.content === "normal") return;
    var w = parseFloat(antes.width);
    var h = parseFloat(antes.height);
    if (!w || !h) return;
    var texto = null;
    for (var i = 0; i < el.childNodes.length; i++) {
      if (el.childNodes[i].nodeType === 3 && el.childNodes[i].textContent.trim()) {
        texto = el.childNodes[i];
        break;
      }
    }
    if (!texto) return;
    var linhas = linhasDoTexto(texto);
    if (!linhas.length) return;
    var linha = linhas[0];
    var margem = parseFloat(antes.marginRight) || 0;
    var x = linha.caixa.left - base.left - margem - w;
    var y = linha.caixa.top - base.top + (linha.caixa.height - h) / 2;
    ctx.fillStyle = antes.backgroundColor;
    trilha(ctx, x, y, w, h, Math.min(parseFloat(antes.borderRadius) || 0, w / 2, h / 2));
    ctx.fill();
  }

  function pintarTexto(ctx, no, origem, base) {
    var estilo = getComputedStyle(origem);
    ctx.font = estilo.font;
    ctx.fillStyle = estilo.color;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    if ("letterSpacing" in ctx && /px$/.test(estilo.letterSpacing)) ctx.letterSpacing = estilo.letterSpacing;
    linhasDoTexto(no).forEach(function (linha) {
      var texto = linha.texto;
      if (estilo.textTransform === "uppercase") texto = texto.toUpperCase();
      else if (estilo.textTransform === "lowercase") texto = texto.toLowerCase();
      var x = linha.caixa.left - base.left;
      var y = linha.caixa.top - base.top + linha.caixa.height / 2;
      var medida = ctx.measureText(texto).width;
      ctx.save();
      if (medida > linha.caixa.width + 0.5 && medida > 0) {
        ctx.translate(x, y);
        ctx.scale(linha.caixa.width / medida, 1);
        ctx.fillText(texto, 0, 0);
      } else {
        ctx.fillText(texto, x, y);
      }
      ctx.restore();
    });
  }

  function linhasDoTexto(no) {
    var texto = no.textContent || "";
    var linhas = [];
    var inicio = 0;
    var range = document.createRange();
    while (inicio < texto.length && /\s/.test(texto.charAt(inicio))) inicio++;
    while (inicio < texto.length) {
      var fim = inicio + 1;
      range.setStart(no, inicio);
      range.setEnd(no, Math.min(fim, texto.length));
      var primeira = range.getClientRects()[0];
      if (!primeira) {
        inicio++;
        continue;
      }
      while (fim < texto.length) {
        range.setEnd(no, fim + 1);
        var rects = range.getClientRects();
        if (rects.length !== 1 || Math.abs(rects[0].top - primeira.top) > 1) break;
        fim++;
      }
      range.setStart(no, inicio);
      range.setEnd(no, fim);
      linhas.push({ texto: texto.slice(inicio, fim).trim(), caixa: range.getBoundingClientRect() });
      inicio = fim;
      while (inicio < texto.length && /\s/.test(texto.charAt(inicio))) inicio++;
    }
    return linhas.filter(function (linha) { return linha.texto; });
  }

  function pintarImagem(ctx, img, base) {
    if (!img.naturalWidth) return;
    var caixa = img.getBoundingClientRect();
    var x = caixa.left - base.left;
    var y = caixa.top - base.top;
    var estilo = getComputedStyle(img);
    var escalaImg = estilo.objectFit === "cover"
      ? Math.max(caixa.width / img.naturalWidth, caixa.height / img.naturalHeight)
      : Math.min(caixa.width / img.naturalWidth, caixa.height / img.naturalHeight);
    var w = img.naturalWidth * escalaImg;
    var h = img.naturalHeight * escalaImg;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, caixa.width, caixa.height);
    ctx.clip();
    ctx.drawImage(img, x + (caixa.width - w) / 2, y + (caixa.height - h) / 2, w, h);
    ctx.restore();
  }

  function pintarFundo(ctx, estilo, x, y, largura, altura) {
    var gradiente = (estilo.backgroundImage || "").match(/rgba?\([^)]+\)|#[0-9a-fA-F]{3,8}/g);
    if (estilo.backgroundImage && estilo.backgroundImage.indexOf("gradient") !== -1 && gradiente && gradiente.length > 1) {
      var pintura = ctx.createLinearGradient(x, y, x, y + altura);
      gradiente.forEach(function (cor, indice) {
        pintura.addColorStop(indice / (gradiente.length - 1), cor);
      });
      ctx.fillStyle = pintura;
      ctx.fill();
      return;
    }
    if (fundoVisivel(estilo)) {
      ctx.fillStyle = estilo.backgroundColor;
      ctx.fill();
    }
  }

  function fundoVisivel(estilo) {
    var partes = (estilo.backgroundColor || "").match(/[\d.]+/g);
    return !!(partes && (partes.length < 4 || parseFloat(partes[3]) > 0.05));
  }

  function fundoOpaco(el) {
    var atual = el;
    while (atual) {
      var cor = getComputedStyle(atual).backgroundColor;
      var partes = cor.match(/[\d.]+/g);
      if (partes && (partes.length < 4 || parseFloat(partes[3]) > 0.9)) return cor;
      atual = atual.parentElement;
    }
    return "#121316";
  }

  function blobDe(tela) {
    return new Promise(function (resolve, reject) {
      tela.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error("blob"));
      }, "image/png");
    });
  }

  function trilha(ctx, x, y, largura, altura, raio) {
    ctx.beginPath();
    ctx.moveTo(x + raio, y);
    ctx.arcTo(x + largura, y, x + largura, y + altura, raio);
    ctx.arcTo(x + largura, y + altura, x, y + altura, raio);
    ctx.arcTo(x, y + altura, x, y, raio);
    ctx.arcTo(x, y, x + largura, y, raio);
    ctx.closePath();
  }

  document.querySelectorAll("#ecossistema .cine-fold").forEach(function (botao) {
    botao.addEventListener("click", function () {
      var aberto = botao.getAttribute("aria-expanded") === "true";
      var painel = document.getElementById(botao.getAttribute("aria-controls"));
      var cartao = botao.closest("article");
      botao.setAttribute("aria-expanded", aberto ? "false" : "true");
      botao.textContent = aberto ? "Maximizar" : "Minimizar";
      if (painel) painel.hidden = aberto;
      if (cartao) cartao.classList.toggle("is-min", aberto);
    });
  });
})();

