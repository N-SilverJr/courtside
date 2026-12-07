import { lazy } from 'react';
import { Route, Routes } from 'react-router';
import { AppLayout } from './layouts/AppLayout';

// Route-level code splitting.
const HomePage = lazy(() => import('./pages/HomePage'));
const ScoresPage = lazy(() => import('./pages/ScoresPage'));
const LeaguesPage = lazy(() => import('./pages/LeaguesPage'));
const LeaguePage = lazy(() => import('./pages/LeaguePage'));
const NewsPage = lazy(() => import('./pages/NewsPage'));
const FavouritesPage = lazy(() => import('./pages/FavouritesPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const DataSourcesPage = lazy(() => import('./pages/DataSourcesPage'));
const GamePage = lazy(() => import('./pages/GamePage'));
const TeamPage = lazy(() => import('./pages/TeamPage'));
const PlayerPage = lazy(() => import('./pages/PlayerPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const SignupPage = lazy(() => import('./pages/SignupPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const UpdatePasswordPage = lazy(() => import('./pages/UpdatePasswordPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const DesignSystemPage = import.meta.env.DEV ? lazy(() => import('./pages/DesignSystemPage')) : null;

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="scores" element={<ScoresPage />} />
        <Route path="leagues" element={<LeaguesPage />} />
        <Route path="leagues/:id" element={<LeaguePage />} />
        <Route path="news" element={<NewsPage />} />
        <Route path="favourites" element={<FavouritesPage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="games/:id" element={<GamePage />} />
        <Route path="teams/:id" element={<TeamPage />} />
        <Route path="players/:id" element={<PlayerPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="signup" element={<SignupPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="update-password" element={<UpdatePasswordPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="settings/sources" element={<DataSourcesPage />} />
        {DesignSystemPage && <Route path="dev/design" element={<DesignSystemPage />} />}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
