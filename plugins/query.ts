import { VueQueryPlugin, QueryClient } from "@tanstack/vue-query";
export default defineNuxtPlugin((app) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { staleTime: 60000, retry: false, refetchOnWindowFocus: false },
    },
  });
  app.vueApp.use(VueQueryPlugin, { queryClient });
});
