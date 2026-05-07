import readline from 'readline';
import fs from 'fs';
import path from 'path';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const ask = (question) => new Promise((resolve) => rl.question(question, resolve));

async function main() {
  console.log('=============================================');
  console.log('🚀 Instalação do CRM WhatsApp SaaS');
  console.log('=============================================\n');
  console.log('Para configurar o sistema, precisamos definir os domínios que você utilizará.\n');

  const frontendDomain = await ask('1. Domínio do Frontend (ex: app.suaempresa.com): ');
  const backendDomain = await ask('2. Domínio do Backend API (ex: api.suaempresa.com): ');
  const evoDomain = await ask('3. Domínio da Evolution API (ex: evo.suaempresa.com): ');

  console.log('\nGerando arquivos de configuração...');

  // Backend .env
  const backendEnvPath = path.join(process.cwd(), 'backend', '.env');
  let backendEnv = '';
  if (fs.existsSync(backendEnvPath)) {
    backendEnv = fs.readFileSync(backendEnvPath, 'utf8');
  } else if (fs.existsSync(path.join(process.cwd(), 'backend', '.env.example'))) {
    backendEnv = fs.readFileSync(path.join(process.cwd(), 'backend', '.env.example'), 'utf8');
  }
  
  backendEnv = backendEnv.replace(/FRONTEND_URL=.*/g, `FRONTEND_URL=https://${frontendDomain}`);
  backendEnv = backendEnv.replace(/EVO_API_URL=.*/g, `EVO_API_URL=https://${evoDomain}`);
  if (!backendEnv.includes('FRONTEND_URL=')) backendEnv += `\nFRONTEND_URL=https://${frontendDomain}`;
  if (!backendEnv.includes('EVO_API_URL=')) backendEnv += `\nEVO_API_URL=https://${evoDomain}`;
  
  fs.writeFileSync(backendEnvPath, backendEnv);

  // Frontend .env
  const frontendEnvPath = path.join(process.cwd(), 'frontend', '.env');
  let frontendEnv = `VITE_API_URL=https://${backendDomain}/api\n`;
  fs.writeFileSync(frontendEnvPath, frontendEnv);

  console.log('\n✅ Configurações salvas com sucesso nas pastas backend/ e frontend/.');
  console.log('\nPróximos passos recomendados:');
  console.log('1. Suba o banco de dados e Redis via docker-compose');
  console.log('2. Inicie o backend: cd backend && npm install && npm run build && npm start');
  console.log('3. Inicie o frontend: cd frontend && npm install && npm run build');
  console.log('4. Acesse o painel SuperAdmin e insira as credenciais do Evolution API.');
  console.log('=============================================');
  
  rl.close();
}

main().catch(console.error);
