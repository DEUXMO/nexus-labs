% Hace con SWI-Prolog lo mismo que el editor: lee un programa, responde cada «?- …» y se detiene en el primer error.
% Uso: LC_ALL=C.UTF-8 swipl -q real.pl -- programa.pl. Cada respuesta va en una línea; «?» separa las preguntas.
:- set_prolog_flag(verbose_load, silent), set_prolog_flag(verbose, silent), style_check(-singleton), style_check(-discontiguous).
:- use_module(library(lists)), use_module(library(solution_sequences)).
:- initialization(empezar, main).

empezar :-
    current_prolog_flag(argv, Args), last(Args, Archivo),
    ( catch(leer(Archivo, Ts), _, fail) -> true ; writeln('NO SE LEE'), halt(0) ),
    ( catch((guardar(Ts), fijar(Ts)), _, fail) -> true ; writeln('NO SE CARGA'), halt(0) ),
    ( catch(preguntar(Ts), _, (acabar_linea, writeln('ERROR'), fail)) -> true ; true ),
    halt(0).

leer(Archivo, Ts) :- setup_call_cleanup(open(Archivo, read, S, [encoding(utf8)]), leer_todo(S, Ts), close(S)).
leer_todo(S, Ts) :-
    read_term(S, T, [variable_names(Vs)]),
    ( T == end_of_file -> Ts = [] ; Ts = [T-Vs|R], leer_todo(S, R) ).

guardar([]).
guardar([(?- _)-_|R]) :- !, guardar(R).
guardar([(:- dynamic(Q))-_|R]) :- !, user:dynamic(Q), guardar(R).
guardar([T-_|R]) :- user:assertz(T), guardar(R).

% Como en un archivo: lo que no se anuncia con «dynamic» no se puede cambiar.
fijar(Ts) :-
    findall(N/A, ( member(T-_, Ts), T \= (?- _), T \= (:- _), (T = (H :- _) -> true ; T = H), functor(H, N, A) ), Ps),
    findall(N/A, ( member((:- dynamic(Q))-_, Ts), junto(Q, N/A) ), Ds),
    sort(Ps, Us), forall(( member(P, Us), \+ memberchk(P, Ds) ), compile_predicates([user:P])).
junto((A, B), P) :- !, ( junto(A, P) ; junto(B, P) ).
junto(P, P).

preguntar([]).
preguntar([(?- G)-Vs|R]) :- !, writeln('?'), una(G, Vs), preguntar(R).
preguntar([_|R]) :- preguntar(R).

una(G, Vs) :-
    State = cuenta(0),
    call_with_inference_limit(( limit(31, user:G), arg(1, State, N), M is N+1, nb_setarg(1, State, M),
      ( M > 30 -> writeln('…') ; mostrar(Vs) ), fail ; true ), 3000000, L),
    ( L == inference_limit_exceeded -> throw(vueltas) ; true ),
    acabar_linea,
    ( State = cuenta(0) -> writeln(false) ; true ).
acabar_linea :- line_position(user_output, P), ( P > 0 -> nl ; true ).

mostrar(Vs) :-
    acabar_linea,
    findall(N=V, (member(N=V, Vs), nonvar(V), \+ sub_atom(N, 0, 1, _, '_')), Bs),
    ( Bs == [] -> writeln(true) ; pares(Bs), nl ).
pares([N=V]) :- !, par(N, V).
pares([N=V|R]) :- par(N, V), write(', '), pares(R).
par(N, V) :- write(N), write(' = '),
    with_output_to(string(S), write_term(V, [quoted(true), priority(699), max_depth(0)])), sin_nombres(S, S2), write(S2).
% Las variables sin valor salen como _123: aquí basta con «_».
sin_nombres(S, R) :- string_codes(S, Cs), limpiar(Cs, Ds), string_codes(R, Ds).
limpiar([], []).
limpiar([0'_, D|T], [0'_|R]) :- code_type(D, digit), !, saltar(T, T2), limpiar(T2, R).
limpiar([0'_, 0'G, D|T], [0'_|R]) :- code_type(D, digit), !, saltar(T, T2), limpiar(T2, R).
limpiar([C|T], [C|R]) :- limpiar(T, R).
saltar([D|T], R) :- code_type(D, digit), !, saltar(T, R).
saltar(T, T).
