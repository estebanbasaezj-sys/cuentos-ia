import { withAuth } from 'next-auth/middleware';

export default withAuth({
  pages: { signIn: '/login' },
});

// Explorar, crear y los favoritos funcionan sin cuenta; esto solo existe dentro de una.
export const config = {
  matcher: ['/generando/:path*', '/cuento/:path*', '/perfil/:path*'],
};
