#!/usr/bin/env python3
"""Gera workflows/investigar-logs-v2.json a partir destas fontes. Com --publish, cria ou atualiza no n8n."""
import json, os, subprocess, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '../../..'))
EXPORT = os.path.join(ROOT, 'workflows/investigar-logs-v2.json')
read = lambda f: open(os.path.join(HERE, f)).read()
glossary = json.loads(subprocess.check_output(['node', '-e', 'console.log(JSON.stringify(require("./glossary")))'], cwd=HERE))
table = '\n'.join(f'{s[0]} | {s[1]} | {s[2] or "-"}' for s in glossary)
code = lambda f: read(f).replace('__GLOSSARY__', json.dumps(glossary, ensure_ascii=False))

def prompt(f):
    system, context = read(f).replace('__TABLE__', table).split('\n## Contexto', 1)
    return {'promptType': 'define', 'text': '=## Contexto' + context,
            'messages': {'messageValues': [{'message': system.rstrip('\n') + '\n'}]}, 'batching': {}}

def node(name, type_, version, x, y, params, **extra):
    return {'id': 'logs2-' + name.lower().replace(' ', '-').replace('?', ''), 'name': name, 'type': type_,
            'typeVersion': version, 'position': [x, y], 'parameters': params, **extra}

def model(name, x):
    return node(name, '@n8n/n8n-nodes-langchain.lmChatOpenAi', 1.2, x, 240,
                {'model': {'__rl': True, 'value': 'gpt-4.1-mini', 'mode': 'list', 'cachedResultName': 'gpt-4.1-mini'},
                 'options': {'responseFormat': 'json_object', 'temperature': 0}},
                credentials={'openAiApi': {'id': '0LtvSfR1BUp6aWpc', 'name': 'OpenAi account'}})

def fixed(name, x, y, reason):
    out = {'encontrado': False, 'logs': [], 'diagnostico': None, 'acao_sugerida': None, 'escalar': True,
           'motivo_escalar': reason, 'ask_user': None}
    return node(name, 'n8n-nodes-base.set', 3.4, x, y, {'mode': 'raw', 'jsonOutput': json.dumps(out, ensure_ascii=False), 'options': {}})

def js(name, x, f):
    return node(name, 'n8n-nodes-base.code', 2, x, 0, {'jsCode': code(f)}, notes=code(f).split('\n')[0].lstrip('/ '))

chain = '@n8n/n8n-nodes-langchain.chainLlm'
nodes = [
    node('Input', 'n8n-nodes-base.executeWorkflowTrigger', 1.1, 0, 0, {'workflowInputs': {'values': [{'name': 'problema'}, {'name': 'userId'}]}}),
    node('Valid userId?', 'n8n-nodes-base.if', 2.2, 220, 0, {'conditions': {
        'options': {'caseSensitive': True, 'leftValue': '', 'typeValidation': 'strict', 'version': 2},
        'conditions': [{'id': 'logs2-uid', 'leftValue': "={{ /^[0-9a-f]{24}$/.test(String($json.userId ?? '')) }}", 'rightValue': '',
                        'operator': {'type': 'boolean', 'operation': 'true', 'singleValue': True}}], 'combinator': 'and'}, 'options': {}}),
    node('Query Builder', chain, 1.9, 440, 0, prompt('builder.md'), onError='continueRegularOutput'),
    model('Query Builder Model', 440),
    js('Guard', 800, 'guard.js'),
    node('Run Query', '@n8n/n8n-nodes-langchain.mcpClient', 1.1, 1020, 0, {
        'endpointUrl': 'http://mongodb-mcp-logs-b1huk1-mongodb-mcp-cadastro-1:3000/mcp',
        'tool': {'__rl': True, 'value': 'aggregate', 'mode': 'list', 'cachedResultName': 'aggregate'},
        'inputMode': 'json', 'jsonInput': '={{ JSON.stringify($json.args) }}', 'options': {'timeout': 15000}},
        onError='continueRegularOutput'),
    js('Merge', 1240, 'merge.js'),
    node('Answer', chain, 1.9, 1460, 0, prompt('answer.md'), onError='continueErrorOutput'),
    model('Answer Model', 1460),
    js('Validate Output', 1820, 'validate.js'),
    fixed('Query Failed', 1820, 200, 'falha ao analisar logs'),
    fixed('Identity Denied', 440, -200, 'identidade ausente ou invalida; consulta negada'),
]
link = lambda *targets: [[{'node': t, 'type': 'main', 'index': 0}] if t else [] for t in targets]
connections = {
    'Input': {'main': link('Valid userId?')},
    'Valid userId?': {'main': link('Query Builder', 'Identity Denied')},
    'Query Builder': {'main': link('Guard')},
    'Guard': {'main': link('Run Query')},
    'Run Query': {'main': link('Merge')},
    'Merge': {'main': link('Answer')},
    'Answer': {'main': link('Validate Output', 'Query Failed')},
    **{m: {'ai_languageModel': [[{'node': m.replace(' Model', ''), 'type': 'ai_languageModel', 'index': 0}]]}
       for m in ('Query Builder Model', 'Answer Model')},
}
workflow = {'name': '[TEST] investigar_logs v2 (cadeia: consultas → resposta)', 'nodes': nodes,
            'connections': connections, 'settings': {'executionOrder': 'v1'}}

if '--publish' in sys.argv:
    env = {}
    for path in (os.path.join(ROOT, '.env'), os.path.join(ROOT, '../.env')):
        if os.path.exists(path):
            for line in open(path):
                if '=' in line and not line.startswith('#'):
                    k, v = line.strip().split('=', 1)
                    env.setdefault(k, v.strip('"\''))

    def call(method, path, body=None):
        req = urllib.request.Request(env['N8N_URL'].rstrip('/') + '/api/v1/workflows' + path, method=method,
                                     data=json.dumps(body).encode() if body else None,
                                     headers={'X-N8N-API-KEY': env['N8N_API_KEY'], 'Content-Type': 'application/json',
                                              'User-Agent': 'n8n-pull-script/1.0'})
        return json.load(urllib.request.urlopen(req, timeout=60))

    old = json.load(open(EXPORT)) if os.path.exists(EXPORT) else {}
    if old.get('id'):
        live = {n['name']: n['parameters'] for n in call('GET', '/' + old['id'])['nodes']}
        drift = [n['name'] for n in old['nodes'] if live.get(n['name']) != n['parameters']]
        if drift:
            raise SystemExit(f'editado no n8n desde o último export: {drift}')
        saved = call('PUT', '/' + old['id'], workflow)
    else:
        saved = call('POST', '', workflow)
    saved = call('POST', f"/{saved['id']}/activate")
    workflow = {k: saved[k] for k in ('id', 'name', 'nodes', 'connections', 'settings', 'active')}
    print('publicado', saved['id'], 'ativo =', saved['active'])

json.dump(workflow, open(EXPORT, 'w'), ensure_ascii=False, indent=2)
open(EXPORT, 'a').write('\n')
