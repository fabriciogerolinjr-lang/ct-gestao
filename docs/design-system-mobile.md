# CT Gestão — sistema visual e experiência mobile

**Status:** padrão global obrigatório para o produto.  
**Princípio:** uma identidade, uma navegação e uma experiência coerente em todas as telas.

## 1. Mobile-first real

Projetar primeiro para iPhone Pro Max e telas de 6,5 a 6,9 polegadas, contemplando também larguras menores. O conteúdo deve se adaptar sem rolagem horizontal, campos espremidos ou ações pequenas. Desktop é adaptação da mesma experiência, não o ponto de partida.

- Áreas de toque preferencialmente com pelo menos 44–48 px de altura.
- Campos de texto com fonte de 16 px ou maior no celular para evitar zoom automático.
- Formulários em coluna única; dividir campos apenas quando houver ganho claro.
- Respeitar safe areas, teclado virtual e rolagem em modais.
- Ações frequentes acessíveis com uma mão.

## 2. Identidade CT em todas as telas

- Azul-marinho como base; azul vivo como cor de ação e destaque.
- Roxo apenas como acento secundário discreto.
- Logo CT Gestão no cabeçalho de todas as telas autenticadas.
- Mesma tipografia, escala de títulos, ícones, cartões, bordas, sombras e estados.
- Nenhum perfil ou módulo pode criar uma identidade visual própria.
- Quando o logo oficial em arquivo for disponibilizado, substituir o símbolo provisório sem alterar o sistema visual.

## 3. Estrutura fixa de navegação

- Cabeçalho persistente com marca, nome da tela e ações.
- Tela inicial: acesso ao menu principal e botão Sair.
- Telas internas: botão Voltar e botão Atualizar em posição consistente.
- Celular: navegação inferior com até cinco destinos principais; demais módulos ficam no menu Mais.
- Desktop: navegação adaptada, preservando os mesmos nomes, ícones e hierarquia.
- Voltar deve retornar à tela anterior real; se não houver histórico interno, retorna à Visão geral.

## 4. Componentes táteis com profundidade

Botões principais com gradiente azul, borda sutil, sombra inferior e resposta de pressionamento. Botões secundários com contraste suficiente. Estados disabled, loading, pressed, success e error devem ser consistentes. Evitar efeitos 3D exagerados que prejudiquem legibilidade ou acessibilidade.

## 5. Feedback de operações

Toda operação assíncrona deve informar o estado:
1. Em andamento: indicador giratório e texto contextual (por exemplo, “Salvando aluno…”).
2. Sucesso: confirmação clara, como “Aluno cadastrado com sucesso”.
3. Erro: mensagem simples, explicando o que pode ser feito, sem apagar os dados digitados.

Aplicar em cadastro/edição de aluno, professor, agenda, presença, cobrança, pagamento e novos módulos. Evitar spinners sem contexto ou travar a tela inteira quando só um cartão estiver atualizando.

## 6. Consistência entre perfis e módulos futuros

Proprietário, administrador, gerente, financeiro, recepção, professor e aluno usam o mesmo design system. Permissões determinam o que aparece e o que pode ser feito; não alteram o padrão visual. Financeiro, treinos, avaliações, QR check-in, relatórios e futuras abas devem reutilizar os mesmos componentes e padrões de navegação.

## 7. Regras de implementação

- Criar componentes compartilhados para cabeçalho, navegação, botão, campo, cartão, modal, toast e loading.
- Não criar estilos isolados por perfil sem necessidade funcional.
- Cada nova tela deve incluir cabeçalho padrão, voltar, atualizar, título claro, estados de carregamento/vazio/erro/sucesso e comportamento mobile.
- Testar visualmente em larguras de 320, 375, 390, 430 e 440 px, além de tablet e desktop.
- Não considerar pronto um módulo que só funciona bem em desktop.
