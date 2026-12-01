# Pink Games — Especificação do Projeto

## Visão geral

Pink Games é uma plataforma web de jogos em português brasileiro com identidade visual rosa e responsiva. O projeto reúne três experiências:

1. Jogo de Digitação (modo solo)
2. Termo (jogo de adivinhação de palavras)
3. STOP! Online (modo multiplayer em tempo real)

## Objetivo

Entregar uma interface simples e divertida em que o usuário possa:

- Personalizar um perfil com nick e avatar.
- Jogar desafios individuais de digitação e palavras.
- Criar ou entrar em salas de STOP multiplayer.
- Configurar e executar partidas sincronizadas por WebSocket.
- Avaliar respostas e acompanhar pontuação e ranking.

## Stack tecnológica

- Frontend: HTML5, CSS3 e JavaScript puro.
- Backend: Node.js com módulo HTTP nativo.
- Tempo real: biblioteca `ws`.
- Persistência local: `localStorage` do navegador.
- Hospedagem local: servidor HTTP e WebSocket na porta `3000` por padrão.

## Estrutura principal

- `index.html`: estrutura das páginas, modais e seções dos jogos.
- `styles.css`: tema visual, layout responsivo e estados dos componentes.
- `app.js`: estado do frontend, interação dos jogos e comunicação WebSocket.
- `server.js`: servidor estático, criação de salas e sincronização multiplayer.
- `palavras.js`: conjunto de palavras válidas usado pelo Termo.
- `palavras.txt`: lista auxiliar de palavras em texto.
- `package.json`: scripts e dependência `ws`.
- `README.md`: instruções básicas de execução.

## Execução

```powershell
npm install
npm start
```

O projeto fica disponível em `http://localhost:3000`. A porta pode ser alterada pela variável de ambiente `PORT`.

## Perfil do jogador

O perfil é salvo no `localStorage` com a chave `pinkGamesProfile`.

Dados:

- `nick`: nome exibido, limitado a 12 caracteres.
- `avatar`: emoji escolhido pelo usuário.

O perfil é usado pelo cabeçalho e como identificação padrão nas salas de STOP.

## Jogo de Digitação

### Comportamento

- A partida dura 60 segundos.
- Uma palavra aleatória é exibida por vez.
- A palavra precisa ser digitada exatamente antes de avançar.
- Palavras corretas valem 10 pontos.
- O jogo registra quantidade de acertos, erros e WPM.
- Reiniciar começa uma nova partida com contadores zerados.

### Estado

O estado do jogo é mantido em memória durante a sessão e controla:

- Tempo restante.
- Acertos e erros.
- Pontuação.
- Palavra atual.
- Palavras já usadas.
- Intervalo de atualização do cronômetro.

## Termo

### Comportamento

- O usuário recebe uma palavra aleatória de cinco letras.
- Cada partida permite até seis tentativas.
- Apenas palavras presentes em `palavras.js` são aceitas.
- O jogo usa as seguintes cores:
  - Verde: letra correta na posição correta.
  - Amarelo: letra existente em outra posição.
  - Cinza: letra inexistente na palavra.
- O estado pode ser compartilhado por meio do sistema de compartilhamento do navegador ou área de transferência.

### Persistência

O progresso é armazenado no `localStorage` com a chave `pinkGamesTermoState`, incluindo:

- Palavra da rodada.
- Tentativas.
- Avaliações das letras.
- Estado do teclado virtual.
- Status de conclusão e vitória.
- Mensagem atual.

## STOP! Online

### Criação e entrada em salas

- Cada sala possui um código único gerado automaticamente.
- O criador da sala é o administrador/anfitrião.
- A sala pode ser pública ou privada.
- Uma senha opcional pode ser configurada.
- Existe limite configurável de jogadores.
- Apelidos não podem ser repetidos na mesma sala.
- Reconexões usam um `clientId` persistido no `localStorage`.

### Configuração pelo administrador

- Visibilidade pública ou privada.
- Senha.
- Limite de jogadores.
- Quantidade de rodadas.
- Tempo por rodada.
- Bloqueio das letras difíceis K, W, Y e Z.
- Categorias personalizáveis.

### Fluxo da partida

1. Os jogadores entram no lobby.
2. O administrador inicia a partida.
3. O servidor sorteia uma letra ainda não usada.
4. Os jogadores completam todas as categorias antes do tempo terminar ou até alguém apertar STOP.
5. A partida entra na fase de avaliação.
6. Os participantes votam nas respostas: válida, repetida ou inválida.
7. O administrador resolve a rodada.
8. O sistema atualiza o ranking geral.
9. Ao terminar todas as rodadas, o servidor exibe o resultado final.

### Pontuação

- Resposta válida: 10 pontos.
- Resposta repetida: 5 pontos.
- Resposta vazia, inválida ou com letra incorreta: 0 pontos.
- Se não houver votos predominantes, a implementação usa a existência de respostas repetidas para decidir entre válida e repetida.

## Comunicação WebSocket

A conexão usa a URL WebSocket correspondente ao protocolo da página (`ws://` ou `wss://`) e ao host atual.

### Mensagens do cliente

- `create`: cria uma sala.
- `join`: entra em uma sala existente.
- `config`: altera configurações da partida.
- `start`: inicia ou avança uma rodada.
- `answer`: envia as respostas atuais do jogador.
- `stop`: encerra uma rodada imediatamente.
- `vote`: registra o voto de uma resposta.
- `challenge`: registra uma contestação textual.
- `resolve`: solicita a resolução da rodada pelo administrador.

### Mensagens do servidor

- `created`: confirma a criação da sala.
- `joined`: confirma a entrada na sala.
- `room`: envia o estado público da sala.
- `error`: informa falha de validação ou acesso.

## Estado da sala no servidor

Uma sala mantém:

- Código e configurações.
- Senha e visibilidade.
- Identificador do administrador.
- Fase atual: lobby, playing, evaluation, ranking ou finished.
- Rodada atual e total.
- Letra sorteada e letras já usadas.
- Jogadores e pontuações.
- Respostas, votos e desafios.
- Prazo final do cronômetro.
- Jogador ou motivo que acionou o STOP.

## Interface e responsividade

- O layout possui navegação fixa no topo em telas maiores.
- O tema utiliza tons de rosa, lilás e branco.
- Os painéis são exibidos por estado da interface.
- Há adaptações para tablets e celulares.
- O projeto usa fontes Google Fonts Baloo 2 e Inter, com fallback de fontes locais.

## Segurança e validações

- O servidor valida campos principais de configuração e limites.
- Apelidos são limitados a 12 caracteres.
- O conteúdo exibido em listas dinâmicas deve ser escapado no frontend.
- Senhas de sala são comparadas diretamente em memória e não são persistidas em banco.
- A aplicação não possui autenticação de usuários.

## Persistência atual

O projeto atualmente usa somente memória do servidor e `localStorage` no navegador:

- Salas e partidas são perdidas quando o processo Node.js reinicia.
- O perfil, o histórico legado de STOP e o progresso do Termo são persistidos no navegador.
- Não há banco de dados configurado.

## Extensões futuras previstas

- Persistência de salas em banco de dados ou cache compartilhado.
- Registro e autenticação de usuários.
- Histórico de partidas jogadas.
- Limpeza automática de salas vazias ou expiradas.
- Melhor sincronização de reconexão e estado offline.
- Reprodução de partidas ou compartilhamento de resultados.
