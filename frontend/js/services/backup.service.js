import { sessionRepository } from '../repositories/session.repository.js';
import { storage } from '../core/supabase.js';

/**
 * Backup (admin): baixa um .json com a divisão, os dados da biblioteca e o histórico.
 * Os arquivos GIF/vídeo NÃO vão dentro do .json — ficam no Storage do Supabase;
 * o backup guarda o link de cada um.
 */
export const backupService = {
  async download() {
    const [workouts, exercises, media, sessions] = await sessionRepository.exportAll();
    const data = {
      app: 'Samix Workout',
      version: 2,
      exportedAt: new Date().toISOString(),
      workouts,
      exercises,
      media: media.map((m) => ({ ...m, url: storage.publicUrl(m.path) })),
      sessions,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `samix-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return { workouts: workouts.length, exercises: exercises.length, media: media.length, sessions: sessions.length };
  },
};
