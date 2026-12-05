# do-it · Estúdio de posts

Editor no navegador para montar posts e carrosséis do Instagram no padrão visual do Vunno e baixar cada slide em PNG 1080 × 1350.

## O que dá para ajustar

- **Layout por slide:** só texto, foto de fundo, foto + texto (card), foto no topo (dissolvendo no fundo), capa diagonal, celular abaixo do texto ou texto ao lado do celular.
- **Celular:** o aparelho é desenhado no próprio slide e a imagem enviada vira a tela aberta. Dá para mudar tamanho, posição e cor do aparelho, inclinar em 3D (poses prontas ou ajuste fino de giro, inclinação e rotação, com perspectiva e a espessura do aparelho) e ligar ou desligar a ilha da câmera. A imagem da tela tem zoom e posição, sempre cobrindo a tela inteira (não sobra borda), e o celular não sai do slide. No preview, o arraste move a imagem da tela ou o aparelho, conforme a opção escolhida.
- **Tema:** claro (`#fbfaf9`), escuro (`#050506`) ou azul (`#0071e3`).
- **Foto:** envio, zoom, posição (arrastando no preview ou nos controles), véu para leitura e altura do card.
- **Legenda no slide:** sobretítulo, título, texto de apoio, lista de destaques (título e descrição com barra azul), chamada como link com seta ou botão, e letras miúdas. Cada uma tem tamanho, largura, alinhamento e posição vertical próprios.
- **Fontes:** escolha a família do título e a do texto entre Plus Jakarta Sans, Inter, Ubuntu, Poppins, Montserrat, DM Sans, Manrope, Outfit, Playfair Display, DM Serif Display e Bebas Neue. Cada família só é baixada quando algum slide a usa.
- **Foto recortada (PNG ou WebP com fundo transparente):** a transparência é mantida e, na capa diagonal, a pessoa fica por cima dos grafismos, abaixo só do texto e do triângulo azul do canto.
- **Fundo atrás da pessoa recortada:** cinco fotos de ambientes (escritório, escritório à noite, barbearia, restaurante e restaurante à noite, em `assets/fundos/`), com escolha da parte visível da foto; uma cor livre ou uma imagem própria. Tudo começa nítido e o desfoque é ajustado no painel.
- **Formas da capa diagonal:** triângulo do topo, faixa e canto podem ter uma cor só ou uma cor para cada. O triângulo do topo alarga sozinho quando o logo e o nome não cabem nele.
- **Texto sobre a foto:** brilho suave na cor do fundo (padrão), painel semitransparente atrás do bloco ou nenhum, para o texto não se perder na foto.
- **Destaque no título:** escreva `*trecho*` para pintar o trecho de azul ou aplicar o marca-texto.
- **Marca no cabeçalho** (aba "Marca e carrossel", pelo atalho no topo da aba Slide ou clicando no logo do preview): a Vunno vem pronta para aplicar com um clique. Também dá para enviar um logo PNG próprio (com versão opcional para fundos escuros), trocar o nome e ajustar o tamanho do ícone e do nome. "Salvar marca atual" guarda a combinação para usar em qualquer projeto.
- **Carrossel:** cabeçalho com logo, contador `01 / 05`, rodapé com link, indicadores e o convite "Deslize". Cada item pode ser ligado ou desligado. Por slide, o link pode aparecer numa pílula no canto superior e o rodapé pode trazer um texto próprio à direita (ex.: "7 dias grátis").
- **Legenda do post:** texto do Instagram com contador de caracteres e de hashtags.

O preview é o próprio PNG: tudo é desenhado num canvas de 1080 × 1350 com as fontes reais (arquivos .ttf em `fonts/`, todas com licença livre do Google Fonts).

O projeto fica salvo no navegador. Use "Salvar arquivo" para guardar uma cópia em `.json` (com as fotos) e "Abrir projeto" para reabri-la.

## Rodar localmente

Os módulos JS não abrem direto pelo `file://`, então é preciso servir a pasta:

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

## Estrutura

- `index.html` e `styles.css`: a interface.
- `js/render.js`: desenha cada slide (layout, textos, cabeçalho, rodapé e grafismos).
- `js/app.js`: estado, controles, interação com a foto e exportação.
- `js/storage.js`: salvamento no IndexedDB.
