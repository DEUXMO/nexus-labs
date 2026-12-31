export LANG=C.UTF-8
export TERM=xterm-256color
# La rama sale de .git/HEAD sin llamar a git: así el indicador no se siente lento.
nexus_rama() {
  [ -r .git/HEAD ] || return 0
  read -r h < .git/HEAD
  case $h in 'ref: refs/heads/'*) printf ' (%s)' "${h#ref: refs/heads/}" ;; *) printf ' (%.7s)' "$h" ;; esac
}
export PS1='\u@\h:\w$(nexus_rama)\$ '
cd /home/alumno/proyecto
