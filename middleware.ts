import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isPublicRoute = createRouteMatcher([
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/api/(.*)', 
  '/api/products(.*)',
  '/api/collections(.*)',
 
]);


export default clerkMiddleware(async (auth, req) => {
  // Skip Clerk internal routes
  if (req.nextUrl.pathname.startsWith("/_next") || 
      req.nextUrl.pathname.startsWith("/api/webhooks") ||
      req.nextUrl.pathname.startsWith("/favicon.ico")) {
    return;
  }

  // Protect everything else
  if (!isPublicRoute(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    "/((?!_next|.*\\..*).*)", // Exclude static files and internals
    "/(api|trpc)(.*)",
  ],
};
