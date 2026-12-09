module.exports = {
  apps: [
    {
      name: 'hic-akhlak-app',
      cwd: '/home/ubuntu/YayasanHIC/akhlak',
      script: '/home/ubuntu/.bun/bin/bun',
      args: 'run server/src/index.ts',
      interpreter: 'none',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '250M',
      env: {
        NODE_ENV: 'production',
        AKHLAK_HOST: '127.0.0.1',
        AKHLAK_PORT: '4200',
        AKHLAK_DATABASE_PATH: '/home/ubuntu/YayasanHIC/akhlak/server/data/akhlak.sqlite',
        AKHLAK_STATIC_DIR: '/home/ubuntu/YayasanHIC/akhlak/dist',
      },
    },
  ],
};
