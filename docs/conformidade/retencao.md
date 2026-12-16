# Retenção e descarte de dados

Como está implementado hoje. O que depende do servidor FAL não pôde ser verificado, porque o código dele não está neste repositório.

| Dado | Onde fica | Prazo | Justificativa | Como é apagado | Verificado |
| --- | --- | --- | --- | --- | --- |
| Registros do usuário (finanças, hábitos, metas, estudos, sono, nome) | Aparelho (localStorage e IndexedDB) | Até o usuário excluir | Execução do contrato | Configurações → Privacidade → Excluir todos os meus dados | Sim, por teste automatizado |
| Registro de aceites | Aparelho e backup | Até o usuário excluir | Provar o aceite | Junto com a exclusão acima | Sim |
| Comprovante de exclusão (código e data) | Aparelho (`fin_exclusao`) | Até o usuário limpar os dados do navegador | Provar que a exclusão foi feita | Limpando os dados do site no navegador | Sim |
| Liberação de acesso do aparelho (`fin_ok`, licença) | Aparelho | Enquanto o app estiver instalado | Manter o acesso pago | Apagando o app | Sim |
| Resumo do dia e conversa com a LUA | Servidor FAL | Último resumo; conversa até excluir ou retirar a autorização | Funcionamento da LUA (consentimento) | Rota `/api/app/dados/apagar`, chamada ao retirar a autorização de IA ou excluir os dados | Só a chamada do app. A exclusão no servidor não foi verificada |
| Cópia da sincronização | Servidor FAL | Só a mais recente | Sincronizar aparelhos (consentimento) | Mesma rota acima | Não verificado |
| Inscrição de notificações | Servidor FAL | Até desligar ou excluir | Enviar lembretes (consentimento) | O app cancela a inscrição ao excluir os dados | Parcial |
| E-mail e licença da compra | Servidor FAL e plataforma de venda | Enquanto ativo e depois até 5 anos | Defesa em reclamações de consumo (CDC art. 27) | **[A PREENCHER: rotina de descarte no servidor]** | Não verificado |
| Dados fiscais da compra | Plataforma de venda | Prazo da legislação fiscal | Obrigação legal | Pela plataforma | Não verificado |
| Dados enviados à Anthropic e ao Google (voz) | Provedores | Prazo curto definido por eles | Segurança dos provedores | Pelos provedores | Não verificado |

## Pendências

- Criar no servidor FAL uma rotina que apague e-mail e licença 5 anos depois do fim do acesso.
- Confirmar, com um teste no servidor, que `/api/app/dados/apagar` apaga resumo, conversa, cópia da sincronização e inscrição de notificações.
