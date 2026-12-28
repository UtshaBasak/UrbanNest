import { useCallback } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { useIsLive } from '../hooks/useLive';
import { http } from './client';
import { t } from '../i18n';

// Every read and write the pages make. The first part of a key names the data, so a change can
// refresh everything it touches by name.

// How often a page asks for news. Seldom while the server tells it by itself, see hooks/useLive.js.
const MESSAGE_POLL_MS = 15_000;
const LIVE_POLL_MS = 5 * 60_000;

const useList = (key, path, params, options) =>
  useQuery({
    queryKey: [...key, params],
    queryFn: () => http.get(path, params),
    placeholderData: keepPreviousData,
    ...options,
  });

// The page's own onSuccess (such as going to another page) has to run before the refreshed data
// arrives, since that can remove the component that asked. So the refresh is not waited for,
// unless `settle` keeps the change pending until the new data is on screen.
const useChange = (mutationFn, { refresh = [], success, settle = false, ...options } = {}) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      if (success) toast.success(success);
      const refreshed = Promise.all(
        refresh.map((name) => client.invalidateQueries({ queryKey: [name] }))
      );
      return settle ? refreshed : undefined;
    },
    onError: (error) => toast.error(error.message),
    ...options,
  });
};

// Shown by the form itself, next to the fields
const quiet = { onError: undefined };

// --- Site ---
export const useStats = () => useQuery({ queryKey: ['stats'], queryFn: () => http.get('/stats') });

// --- Listings ---
export const useProperties = (params, options) =>
  useList(['properties', 'list'], '/properties', params, options);
export const useMapProperties = (params, options) =>
  useList(['properties', 'map'], '/properties/map', params, options);
export const useFacets = () =>
  useQuery({ queryKey: ['properties', 'facets'], queryFn: () => http.get('/properties/facets') });
export const useTopRated = () =>
  useQuery({
    queryKey: ['properties', 'top-rated'],
    queryFn: () => http.get('/properties/top-rated', { limit: 8 }),
  });
export const useSuggested = ({ enabled }) =>
  useQuery({
    queryKey: ['properties', 'suggested'],
    queryFn: () => http.get('/properties/suggested'),
    enabled,
  });
export const useProperty = (id, options) =>
  useQuery({
    queryKey: ['properties', 'one', id],
    queryFn: async () => (await http.get(`/properties/${id}`)).property,
    enabled: Boolean(id),
    ...options,
  });
export const usePopularSearches = (enabled) =>
  useQuery({
    queryKey: ['popular-searches'],
    queryFn: async () => (await http.get('/searches/popular')).popular,
    staleTime: 10 * 60_000,
    enabled,
  });
/** Notes a search that was sent, for the administrators. Nobody has to know when that fails. */
export const logSearch = (text) => {
  void http.post('/searches', { text: text.slice(0, 80) }).catch(() => {});
};
/** Counts a look at a listing. Nobody has to know when that fails. */
export const countView = (id) => http.post(`/properties/${id}/view`).catch(() => {});
export const useWatchProperty = (id) =>
  useChange(
    (watch) =>
      watch ? http.put(`/properties/${id}/watch`) : http.delete(`/properties/${id}/watch`),
    { refresh: ['properties'], settle: true }
  );
export const useOwnerProperties = (ownerId, params) =>
  useList(['properties', 'owner', ownerId], `/properties/owner/${ownerId}`, params, {
    enabled: Boolean(ownerId),
  });
export const useSaveProperty = (id) =>
  useChange((data) => (id ? http.put(`/properties/${id}`, data) : http.post('/properties', data)), {
    refresh: ['properties', 'stats', 'admin'],
    success: id ? t('Listing updated') : t('Your listing is live'),
    ...quiet,
  });
export const useDeleteProperty = () =>
  useChange((id) => http.delete(`/properties/${id}`), {
    refresh: ['properties', 'bookings', 'stats', 'admin'],
    success: t('Listing removed'),
  });

// --- Bookings ---
export const useMyBookings = (params, options) =>
  useList(['bookings'], '/bookings/my', params, options);
export const useCreateBooking = () =>
  useChange((data) => http.post('/bookings', data), {
    refresh: ['bookings'],
    success: t('Request sent. The owner has been told.'),
    ...quiet,
  });
const bookingChange = { refresh: ['bookings', 'properties', 'users', 'admin'] };
export const useDecideBooking = () =>
  useChange(({ id, ...decision }) => http.put(`/bookings/${id}/status`, decision), bookingChange);
export const useCancelBooking = () =>
  useChange((id) => http.put(`/bookings/${id}/cancel`), {
    ...bookingChange,
    success: t('Booking cancelled'),
  });
export const useDeleteBooking = () =>
  useChange((id) => http.delete(`/bookings/${id}`), {
    refresh: ['bookings', 'admin'],
    success: t('Removed'),
  });

// --- Leaving early ---
export const useLeaveRequests = () =>
  useQuery({ queryKey: ['leave-requests'], queryFn: () => http.get('/leave-requests/my') });
export const useCreateLeaveRequest = () =>
  useChange((data) => http.post('/leave-requests', data), {
    refresh: ['leave-requests'],
    success: t('Request sent. The owner has been told.'),
    ...quiet,
  });
export const useDecideLeaveRequest = () =>
  useChange(({ id, ...decision }) => http.put(`/leave-requests/${id}/decision`, decision), {
    refresh: ['leave-requests', 'bookings', 'properties'],
    success: t('Your decision was sent'),
  });

// --- Reviews of homes ---
export const usePropertyReviews = (id, params) =>
  useList(['reviews', 'property', id], `/reviews/property/${id}`, params, { enabled: Boolean(id) });
export const useMyReviews = (role, params) =>
  useList(['reviews', role], role === 'owner' ? '/reviews/my-properties' : '/reviews/my', params);
export const useCanReview = (propertyId, enabled) =>
  useQuery({
    queryKey: ['reviews', 'eligible', propertyId],
    queryFn: () => http.get('/reviews/can-review/check', { propertyId }),
    enabled,
  });
export const useCreateReview = () =>
  useChange((data) => http.post('/reviews', data), {
    refresh: ['reviews', 'properties', 'stats'],
    success: t('Thank you for your review'),
    ...quiet,
  });
export const useDeleteReview = () =>
  useChange((id) => http.delete(`/reviews/${id}`), {
    refresh: ['reviews', 'properties', 'stats'],
    success: t('Review removed'),
  });

export const useReplyToReview = () =>
  useChange(({ id, text }) => http.put(`/reviews/${id}/reply`, { text }), {
    refresh: ['reviews'],
    success: t('Your answer is on the site'),
    ...quiet,
  });
export const useRemoveReply = () =>
  useChange((id) => http.delete(`/reviews/${id}/reply`), {
    refresh: ['reviews'],
    success: t('Removed'),
  });

// --- People ---
export const useUsers = (params, options) => useList(['users', 'list'], '/users', params, options);
export const useUserProfile = (id) =>
  useQuery({
    queryKey: ['users', 'one', id],
    queryFn: () => http.get(`/users/${id}`),
    enabled: Boolean(id),
  });
export const useUserRatings = (id, params) =>
  useList(['users', 'ratings', id], `/ratings/${id}`, params, { enabled: Boolean(id) });
export const useCanRate = (rateeId, context, enabled) =>
  useQuery({
    queryKey: ['users', 'can-rate', rateeId, context],
    queryFn: async () => (await http.get('/ratings/can-rate/check', { rateeId, context })).canRate,
    enabled,
  });
export const useRateUser = () =>
  useChange((data) => http.post('/ratings', data), {
    refresh: ['users'],
    success: t('Your rating was saved'),
    ...quiet,
  });

// --- Favourites (tenants) ---
export const useFavourites = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['favourites'],
    queryFn: async () => (await http.get('/users/me/favourites')).favourites,
    enabled: user?.role === 'tenant',
  });
};
export const useToggleFavourite = () =>
  useChange(
    ({ itemType, itemId, saved }) =>
      saved
        ? http.delete(`/users/me/favourites/${itemType}/${itemId}`)
        : http.post('/users/me/favourites', { itemType, itemId }),
    { refresh: ['favourites'], settle: true }
  );

// --- Notifications ---
const NOTIFICATION_POLL_MS = 60_000;
export const useNotifications = (params) => {
  const { user } = useAuth();
  const isLive = useIsLive();
  return useList(['notifications'], '/notifications/my', params, {
    enabled: Boolean(user),
    refetchInterval: isLive ? LIVE_POLL_MS : NOTIFICATION_POLL_MS,
  });
};
export const useMarkNotification = () =>
  useChange(
    ({ id, read }) =>
      http.put(
        id
          ? `/notifications/${id}/${read ? 'read' : 'unread'}`
          : `/notifications/${read ? 'read' : 'unread'}-all`
      ),
    { refresh: ['notifications'] }
  );
export const useDeleteNotification = () =>
  useChange((id) => http.delete(`/notifications/${id}`), { refresh: ['notifications'] });

// --- Messages ---
export const useConversations = (params) => useList(['messages', 'list'], '/messages', params);
export const useConversation = (bookingId, limit) => {
  const isLive = useIsLive();
  return useQuery({
    queryKey: ['messages', 'one', bookingId, limit],
    queryFn: () => http.get(`/messages/${bookingId}`, { limit }),
    placeholderData: (previous) => (previous?.booking._id === bookingId ? previous : undefined),
    staleTime: 0,
    refetchInterval: isLive ? LIVE_POLL_MS : MESSAGE_POLL_MS,
  });
};
/** Opening a conversation reads it, so the counters elsewhere are out of date. */
export const useRefreshCounters = () => {
  const client = useQueryClient();
  return useCallback(() => {
    client.invalidateQueries({ queryKey: ['notifications'] });
    client.invalidateQueries({ queryKey: ['messages', 'list'] });
  }, [client]);
};
export const useSendMessage = (bookingId) =>
  useChange((text) => http.post(`/messages/${bookingId}`, { text }), {
    refresh: ['messages'],
    settle: true,
    ...quiet,
  });
export const useBlock = (bookingId) =>
  useChange(
    (blocked) =>
      blocked
        ? http.put(`/messages/${bookingId}/block`)
        : http.delete(`/messages/${bookingId}/block`),
    { refresh: ['messages'] }
  );
export const useReportConversation = (bookingId) =>
  useChange((reason) => http.post(`/messages/${bookingId}/report`, { reason }), {
    success: t('Report sent. Thank you for telling us.'),
    ...quiet,
  });
export const useReportContent = () =>
  useChange((data) => http.post('/reports', data), {
    success: t('Report sent. Thank you for telling us.'),
    ...quiet,
  });
export const useDecideContentReport = () =>
  useChange(({ id, ...decision }) => http.put(`/admin/content-reports/${id}`, decision), {
    refresh: ['admin', 'properties', 'reviews', 'stats'],
    success: t('Report closed'),
  });
export const useCloseReport = () =>
  useChange((id) => http.put(`/admin/reports/${id}/close`), {
    refresh: ['admin'],
    success: t('Report closed'),
  });

// --- Rent ---
export const useRent = (bookingId) =>
  useQuery({ queryKey: ['rent', bookingId], queryFn: () => http.get(`/rent/${bookingId}`) });
const rentChange = { refresh: ['rent'] };
export const useMarkRent = (bookingId) =>
  useChange(({ index, ...details }) => http.put(`/rent/${bookingId}/${index}/paid`, details), {
    ...rentChange,
    success: t('Marked as paid. The tenant is asked to confirm.'),
    ...quiet,
  });
export const useUndoRent = (bookingId) =>
  useChange((index) => http.delete(`/rent/${bookingId}/${index}/paid`), rentChange);
export const useConfirmRent = (bookingId) =>
  useChange((index) => http.put(`/rent/${bookingId}/${index}/confirm`), {
    ...rentChange,
    success: t('Confirmed. The receipt is ready.'),
  });

// --- Rental agreement ---
export const useAgreement = (bookingId) =>
  useQuery({
    queryKey: ['agreement', bookingId],
    queryFn: () => http.get(`/agreements/${bookingId}`),
  });
export const useSaveAgreement = (bookingId) =>
  useChange((terms) => http.put(`/agreements/${bookingId}`, terms), {
    refresh: ['agreement'],
    settle: true,
    success: t('Saved'),
    ...quiet,
  });
// Refreshed after a refusal too: the text may have changed while it was being read
export const useConfirmAgreement = (bookingId) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (version) => http.put(`/agreements/${bookingId}/confirm`, { version }),
    onSuccess: () => toast.success(t('You have both agreed')),
    onSettled: () => client.invalidateQueries({ queryKey: ['agreement'] }),
  });
};

// --- Viewings ---
export const usePropertyViewings = (id) =>
  useQuery({
    queryKey: ['viewings', 'property', id],
    queryFn: () => http.get(`/viewings/property/${id}`),
  });
export const useMyViewings = () =>
  useQuery({ queryKey: ['viewings', 'my'], queryFn: () => http.get('/viewings/my') });
const viewingChange = { refresh: ['viewings'] };
export const useOfferViewings = () =>
  useChange((data) => http.post('/viewings', data), {
    ...viewingChange,
    success: t('Times added'),
    ...quiet,
  });
export const useBookViewing = () =>
  useChange(({ id, note }) => http.put(`/viewings/${id}/book`, { note }), {
    ...viewingChange,
    success: t('Done. The owner has been told.'),
    // Someone else may have been faster: show what is left
    onError: undefined,
  });
export const useCancelViewing = () =>
  useChange((id) => http.put(`/viewings/${id}/cancel`), {
    ...viewingChange,
    success: t('Cancelled'),
  });

// --- Saved searches (tenants) ---
export const useSavedSearches = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['saved-searches'],
    queryFn: async () => (await http.get('/saved-searches')).searches,
    enabled: user?.role === 'tenant',
  });
};
const searchChange = { refresh: ['saved-searches'] };
export const useSaveSearch = () =>
  useChange((search) => http.post('/saved-searches', search), {
    ...searchChange,
    success: t('Search saved. We tell you when a new property matches.'),
  });
export const usePauseSearch = () =>
  useChange(({ id, paused }) => http.put(`/saved-searches/${id}`, { paused }), searchChange);
export const useDeleteSearch = () =>
  useChange((id) => http.delete(`/saved-searches/${id}`), {
    ...searchChange,
    success: t('Search removed'),
  });

// --- Verified owners ---
export const useMyVerification = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['verification'],
    queryFn: () => http.get('/verification/my'),
    enabled: user?.role === 'owner',
  });
};
export const useRequestVerification = () =>
  useChange((note) => http.post('/verification', { note }), {
    refresh: ['verification'],
    success: t('Request sent. We will be in touch.'),
    ...quiet,
  });

// --- Administration ---
export const useAdminStats = () =>
  useQuery({ queryKey: ['admin', 'stats'], queryFn: () => http.get('/admin/stats') });
export const useAdminList = (name, params) => useList(['admin', name], `/admin/${name}`, params);
const adminChange = { refresh: ['admin', 'properties', 'users', 'stats'] };
export const useAdminDelete = () =>
  useChange((path) => http.delete(`/admin/${path}`), { ...adminChange, success: t('Deleted') });
export const useSetAccountStatus = () =>
  useChange(({ id, isActive }) => http.put(`/users/${id}/status`, { isActive }), adminChange);
export const useDecideVerification = () =>
  useChange(({ id, ...decision }) => http.put(`/admin/verifications/${id}`, decision), {
    ...adminChange,
    success: t('Your decision was sent'),
  });
export const useRemoveVerification = () =>
  useChange((id) => http.delete(`/admin/users/${id}/verification`), {
    ...adminChange,
    success: t('Badge removed'),
  });
export const useEditMember = () =>
  useChange(({ id, ...changes }) => http.put(`/users/${id}`, changes), {
    ...adminChange,
    success: t('Saved'),
    ...quiet,
  });
export const useGiveVerification = () =>
  useChange((id) => http.put(`/admin/users/${id}/verification`), {
    ...adminChange,
    success: t('Badge given'),
  });
export const useRestoreProperty = () =>
  useChange((id) => http.put(`/admin/properties/${id}/restore`), {
    ...adminChange,
    success: t('The listing is on the site again'),
  });
export const useSetListingStatus = () =>
  useChange(({ id, availabilityStatus }) => http.put(`/properties/${id}`, { availabilityStatus }), {
    ...adminChange,
    success: t('Listing updated'),
  });
export const useAdminCancelBooking = () =>
  useChange(({ id, reason }) => http.put(`/admin/bookings/${id}/cancel`, { reason }), {
    refresh: ['admin', 'bookings', 'properties'],
    success: t('Booking cancelled'),
    ...quiet,
  });
export const useAdminCancelViewing = () =>
  useChange((id) => http.put(`/admin/viewings/${id}/cancel`), {
    refresh: ['admin'],
    success: t('Cancelled'),
  });
export const useAudience = (audience, enabled) =>
  useQuery({
    queryKey: ['admin', 'audience', audience],
    queryFn: () => http.get('/admin/announcements/audience', { audience }),
    enabled,
  });
export const useSendAnnouncement = () =>
  useChange((data) => http.post('/admin/announcements', data), {
    refresh: ['admin', 'notifications'],
    success: t('Sent'),
    ...quiet,
  });
