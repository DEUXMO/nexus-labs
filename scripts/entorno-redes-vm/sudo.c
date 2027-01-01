/* Un sudo mínimo para el laboratorio: la máquina es de quien practica y vive en su navegador.
   Corre la orden como root, sin contraseña, y conserva el entorno (así el indicador sigue siendo «$ »). */
#include <grp.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <errno.h>
#include <unistd.h>

int main(int argc, char **argv) {
  static char *consola[] = {"sh", NULL};
  char **orden = argv + 1;
  while (*orden && (!strcmp(*orden, "-n") || !strcmp(*orden, "-E") || !strcmp(*orden, "--"))) orden++;
  if (*orden && (!strcmp(*orden, "-i") || !strcmp(*orden, "-s"))) orden = consola;
  if (!*orden || **orden == '-') {
    fprintf(stderr, "uso: sudo ORDEN [ARGUMENTOS]\n");
    return 1;
  }
  if (setgid(0) || setgroups(0, NULL) || setuid(0)) {
    perror("sudo");
    return 1;
  }
  setenv("PATH", "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin", 1);
  execvp(*orden, orden);
  fprintf(stderr, "sudo: %s: %s\n", *orden, errno == ENOENT ? "command not found" : strerror(errno));
  return errno == ENOENT ? 127 : 126;
}
