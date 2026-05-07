-- 010_add_redirect_settings.sql
ALTER TABLE tenants ADD COLUMN redirect_active BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE tenants ADD COLUMN redirect_message TEXT NOT NULL DEFAULT 'Olá! Notei que você já tem um atendimento em andamento no nosso outro número. Por favor, continue seu atendimento por lá para que eu possa te ajudar melhor: https://wa.me/{{number}}';
