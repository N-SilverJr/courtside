import { Router } from 'express';
import { gameBoxScore, gameDetail, gameTeamStats, listGames, liveGames } from '../controllers/gamesController';
import { getLeague, leagueGames, leagueStandings, listLeagues } from '../controllers/leaguesController';
import { listNews } from '../controllers/newsController';
import { playerGameLog, playerProfile, searchAll, teamGames, teamProfile, teamRoster } from '../controllers/profilesController';
import { health, providers } from '../controllers/systemController';
import { addFavourite, deleteFavourite, getNotifications, getPreferences, listFavourites, me, putNotifications, putPreferences, syncFavourites } from '../controllers/userController';
import { requireUser } from '../middleware/auth';

export const apiRouter = Router();

apiRouter.get('/health', health);
apiRouter.get('/providers', providers);

apiRouter.get('/leagues', listLeagues);
apiRouter.get('/leagues/:id', getLeague);
apiRouter.get('/leagues/:id/standings', leagueStandings);
apiRouter.get('/leagues/:id/games', leagueGames);

apiRouter.get('/games', listGames);
apiRouter.get('/games/live', liveGames);
apiRouter.get('/games/:id', gameDetail);
apiRouter.get('/games/:id/boxscore', gameBoxScore);
apiRouter.get('/games/:id/stats', gameTeamStats);

apiRouter.get('/news', listNews);

apiRouter.get('/teams/:id', teamProfile);
apiRouter.get('/teams/:id/roster', teamRoster);
apiRouter.get('/teams/:id/games', teamGames);
apiRouter.get('/players/:id', playerProfile);
apiRouter.get('/players/:id/stats', playerProfile); // season averages are part of the profile
apiRouter.get('/players/:id/gamelog', playerGameLog);
apiRouter.get('/search', searchAll);

// User data (Supabase auth required; RLS enforced with the user's JWT).
apiRouter.get('/user/me', requireUser, me);
apiRouter.get('/user/favorites', requireUser, listFavourites);
apiRouter.post('/user/favorites', requireUser, addFavourite);
apiRouter.post('/user/favorites/sync', requireUser, syncFavourites);
apiRouter.delete('/user/favorites/:kind/:id', requireUser, deleteFavourite);
apiRouter.get('/user/preferences', requireUser, getPreferences);
apiRouter.put('/user/preferences', requireUser, putPreferences);
apiRouter.get('/user/notifications', requireUser, getNotifications);
apiRouter.put('/user/notifications', requireUser, putNotifications);
