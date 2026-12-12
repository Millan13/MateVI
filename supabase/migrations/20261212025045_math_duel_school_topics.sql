set local lock_timeout = '3s';

-- Banco escolar de Math Duel. Las respuestas se materializan únicamente en Supabase.
create function math_duel.school_topic_variants()
returns table (
  topic text, subtopic text, seconds integer, prompt text, answer text,
  distractors text[], diagram jsonb
)
language sql stable security invoker set search_path = ''
as $variants$
  select q.topic, q.subtopic, q.seconds,
    case when strpos(q.prompt, $t$\\$t$) > 0 and strpos(q.prompt, $t$\begin{$t$) = 0
      then $t$\begin{gathered}$t$ || q.prompt || $t$\end{gathered}$t$
      else q.prompt
    end as prompt,
    q.answer, q.distractors,
    case
      when q.topic = 'areas_sombreadas' then jsonb_build_object('kind', 'shaded_frame')
      when q.topic = 'clasificacion_grafica' then jsonb_build_object(
        'kind', 'function_graph',
        'curve', case q.subtopic
          when 'raiz_inyectiva' then 'root'
          when 'parabola_suprayectiva' then 'quadratic'
          when 'grafica_par_suprayectiva' then 'quadratic'
          when 'grafica_par' then 'quadratic'
          when 'grafica_impar' then 'cubic'
          else 'linear'
        end,
        'a', a, 'b', b
      )
    end
  from generate_series(2, 10) as a
  cross join generate_series(2, 9) as b
  cross join lateral (select (array[2,3,5,6,7,10,11,13])[b-1] as r) as radical
  cross join lateral (values
    -- 4.º de preparatoria
    ('factorizacion','factor_comun',50,
      format($t$\text{Factoriza }%sx^2+%sx$t$,a,a*b), format('%sx(x+%s)',a,b),
      array[format('%s(x+%s)',a,b),format('%sx(x-%s)',a,b),format('x(x+%s)',a*b)]),
    ('factorizacion','diferencia_de_cuadrados',55,
      format($t$\text{Factoriza }%sx^2-%s$t$,a*a,b*b),format('(%sx-%s)(%sx+%s)',a,b,a,b),
      array[format('(%sx-%s)^2',a,b),format('(%sx+%s)^2',a,b),format('(%sx-%s)(%sx+%s)',a,b,a,b+1)]),
    ('factorizacion','trinomio_monico',95,
      format($t$\text{Factoriza }x^2+%sx+%s$t$,2*a+b,a*(a+b)), format('(x+%s)(x+%s)',a,a+b),
      array[format('(x-%s)(x-%s)',a,a+b),format('(x+%s)(x+%s)',a,b),format('(x+%s)(x-%s)',a,a+b)]),
    ('productos_notables','cuadrado_binomio',55,
      format($t$\text{Desarrolla }(%sx+%s)^2$t$,a,b), format('%sx^2+%sx+%s',a*a,2*a*b,b*b),
      array[format('%sx^2+%s',a*a,b*b),format('%sx^2+%sx+%s',a*a,a*b,b*b),format('%sx^2-%sx+%s',a*a,2*a*b,b*b)]),
    ('productos_notables','binomios_conjugados',50,
      format($t$\text{Desarrolla }(%sx+%s)(%sx-%s)$t$,a,b,a,b), format('%sx^2-%s',a*a,b*b),
      array[format('%sx^2+%s',a*a,b*b),format('%sx^2+%sx+%s',a*a,2*a*b,b*b),format('%sx^2-%sx+%s',a*a,2*a*b,b*b)]),
    ('productos_notables','cubo_binomio',110,
      format($t$\text{Desarrolla }(x+%s)^3+(x-%s)^3$t$,a,b),
      case when a=b then format('2x^3+%sx',6*a*a)
        else format('2x^3%sx^2+%sx%s',
          concat(case when a>b then '+' end,3*(a-b)),3*(a*a+b*b),
          concat(case when a>b then '+' end,a*a*a-b*b*b))
      end,
      array[format('2x^3+%s',a*a*a+b*b*b),format('2x^3+%sx',a*a+b*b),format('2x^3+%sx^2+%s',3*(a+b),a*a*a+b*b*b)]),

    ('operaciones_polinomios','suma_polinomios',50,
      format($t$\text{Simplifica }(%sx^2+%sx)+(%sx^2+x+2)$t$,a,b,b),format('%sx^2+%sx+2',a+b,b+1),
      array[format('%sx^2+%sx+2',a+b,b),format('%sx^2+%sx+2',a+b+1,b+1),format('%sx^2+%sx',a+b,b+1)]),
    ('operaciones_polinomios','resta_polinomios',60,
      format($t$\text{¿Cuál es el coeficiente de }x\text{ al simplificar?}\\
        (%sx^2+%sx)-(%sx^2-%sx+1)$t$,a,b,b,a),(a+b)::text,null),
    ('operaciones_polinomios','producto_por_monomio',60,
      format($t$\text{Desarrolla }%sx(x^2+%sx-1).$t$,a,b),format('%sx^3+%sx^2-%sx',a,a*b,a),
      array[format('%sx^2+%sx-%s',a,a*b,a),format('%sx^3+%sx^2-x',a,a*b),format('%sx^3+%sx^2+%sx',a,a*b,a)]),
    ('operaciones_polinomios','producto_polinomios',95,
      format($t$\text{Calcula el coeficiente de }x^2\text{ en }(x^2+%sx+1)(x+%s)$t$,a,b),(a+b)::text,null),

    ('fracciones_algebraicas','suma_fracciones',50,
      format($t$\text{Simplifica para }x\ne-1\\ \frac{%s}{x+1}+\frac{%s}{x+1}$t$,a,b),format($t$\frac{%s}{x+1}$t$,a+b),
      array[format($t$\frac{%s}{2x+2}$t$,a+b),format($t$\frac{%s}{x+1}$t$,a-b),format($t$\frac{%s}{x+2}$t$,a+b)]),
    ('fracciones_algebraicas','resta_denominadores_distintos',95,
      format($t$\text{Simplifica para }x\ne0,\,-%s\\ \frac{%s}{x}-\frac{%s}{x+%s}$t$,a,b,b,a),format($t$\frac{%s}{x(x+%s)}$t$,a*b,a),
      array[format($t$-\frac{%s}{x(x+%s)}$t$,a*b,a),format($t$\frac{%s}{x(x+%s)}$t$,b,a),'0']),
    ('fracciones_algebraicas','multiplicacion_fracciones',65,
      format($t$\text{Simplifica para }x\ne-%s\\ \frac{%sx}{x+%s}\cdot\frac{x+%s}{3}$t$,b,a,b,b),format($t$\frac{%sx}{3}$t$,a),
      array[format($t$\frac{%s}{3x}$t$,a),format('%sx',3*a),format($t$\frac{%sx}{3(x+%s)}$t$,a,b)]),
    ('fracciones_algebraicas','division_fracciones',100,
      format($t$\text{Simplifica para }x\ne-%s,\,-%s\\ \frac{x+%s}{%s}\div\frac{x+%s}{x+%s}$t$,a,a+1,a,b,a,a+1),
      format($t$\frac{x+%s}{%s}$t$,a+1,b),
      array[format('%s(x+%s)',b,a+1),format($t$\frac{%s}{x+%s}$t$,b,a+1),format($t$\frac{1}{%s}$t$,b)]),

    ('fracciones_algebraicas','simplificar_por_factorizacion',75,
      format($t$\text{Simplifica para }x\ne-%s\\ \frac{x^2+%sx+%s}{x+%s}$t$,a,2*a+b,a*(a+b),a),
      format('x+%s',a+b),
      array[format('x+%s',a),format('x+%s',2*a+b),format('x-%s',a+b)]),

    ('extraccion_raices','extraer_cuadrado_perfecto',60,
      format($t$\text{Extrae factores de }\sqrt{%s}$t$,a*a*r),format($t$%s\sqrt{%s}$t$,a,r),
      array[format($t$%s\sqrt{%s}$t$,a*a,r),format($t$\sqrt{%s}$t$,a*r),format($t$%s\sqrt{%s}$t$,a,r+1)]),
    ('extraccion_raices','extraer_factor_cubico',95,
      format($t$\text{Extrae factores de }\sqrt[3]{%s}$t$,a*a*a*r),format($t$%s\sqrt[3]{%s}$t$,a,r),
      array[format($t$%s\sqrt{%s}$t$,a,r),format($t$%s\sqrt[3]{%s}$t$,a+1,r),format($t$\sqrt[3]{%s}$t$,a*r)]),

    ('extraccion_raices','extraer_factor_algebraico',75,
      format($t$\text{Extrae factores de }\sqrt{%sx^3},\quad x\ge0.$t$,a*a*r),
      format($t$%sx\sqrt{%sx}$t$,a,r),
      array[format($t$%sx^2\sqrt{%s}$t$,a,r),format($t$%sx\sqrt{%s}$t$,a,r),format($t$%s\sqrt{%sx}$t$,a,r)]),

    ('lenguaje_algebraico','producto_de_una_suma',45,
      format($t$\begin{gathered}\text{Multiplica por %s la suma}\\ \text{de un número }x\text{ y %s.}\end{gathered}$t$,a,b),
      format('%s(x+%s)',a,b),array[format('%sx+%s',a,b),format('%s(x-%s)',a,b),format('x+%s',a*b)]),
    ('lenguaje_algebraico','potencia_de_una_diferencia',60,
      format($t$\begin{gathered}\text{El cuadrado de la diferencia}\\ \text{entre }%sx\text{ y %s.}\end{gathered}$t$,a,b),
      format('(%sx-%s)^2',a,b),array[format('%sx^2-%s',a,b),format('(%sx+%s)^2',a,b),format('(%s-x)^2',b)]),

    ('leyes_exponentes','producto_potencias',45,
      format($t$\text{Halla el exponente de }x\text{ en }x^{%s}\cdot x^{%s}$t$,a,b),(a+b)::text,null),
    ('leyes_exponentes','cociente_potencias',60,
      format($t$\text{Halla el exponente de }x\text{ en }\frac{x^{%s}}{x^{%s}},\ x\ne0$t$,a,b),(a-b)::text,null),
    ('leyes_exponentes','potencia_de_potencia',75,
      format($t$\text{Halla el exponente de }x\text{ en }(x^{%s})^{-%s},\ x\ne0$t$,a,b),(-a*b)::text,null),

    ('notacion_cientifica','exponente_normalizado',50,
      format($t$\begin{gathered}\text{Escribe en notación científica}\\ %s\times10^{%s}\\ \text{¿Cuál es el exponente de 10?}\end{gathered}$t$,a+10*b-1,b-6),
      (b-5)::text,null),
    ('notacion_cientifica','producto_notacion_cientifica',95,
      format($t$\begin{gathered}\text{Expresa el producto en notación científica}\\ (%s\times10^{%s})(5\times10^{2})\\ \text{¿Cuál es el exponente de 10?}\end{gathered}$t$,a-1,b),
      (b+2+case when a>=3 then 1 else 0 end)::text,null),

    ('conjuntos_numericos','racional_no_entero',50,
      format($t$\begin{gathered}\text{¿Cómo se clasifica este número?}\\ %s+\frac1{%s}\end{gathered}$t$,a,b),
      $t$\text{Racional no entero}$t$,array[$t$\text{Natural}$t$,$t$\text{Entero negativo}$t$,$t$\text{Irracional}$t$]),
    ('conjuntos_numericos','entero_negativo',45,
      format($t$\begin{gathered}\text{¿Cómo se clasifica este número?}\\ -(%s+%s)\end{gathered}$t$,a,b),
      $t$\text{Entero negativo}$t$,array[$t$\text{Natural}$t$,$t$\text{Racional no entero}$t$,$t$\text{Irracional}$t$]),
    ('conjuntos_numericos','natural',45,
      format($t$\begin{gathered}\text{¿Cómo se clasifica este número?}\\ %s\cdot%s\end{gathered}$t$,a,b),
      $t$\text{Natural}$t$,array[$t$\text{Entero negativo}$t$,$t$\text{Racional no entero}$t$,$t$\text{Irracional}$t$]),
    ('conjuntos_numericos','irracional_real',55,
      format($t$\begin{gathered}\text{¿Cómo se clasifica este número?}\\ %s+\sqrt{%s}\end{gathered}$t$,a,r),
      $t$\text{Real irracional}$t$,array[$t$\text{Natural}$t$,$t$\text{Entero negativo}$t$,$t$\text{Racional no entero}$t$]),

    ('conjuntos_numericos','pertenencia_a_conjuntos',95,
      format($t$\begin{gathered} t=%s+\sqrt{%s}\\\text{Elige la afirmación verdadera.}\end{gathered}$t$,a,r),
      $t$t\in\mathbb R\setminus\mathbb Q$t$,
      array[$t$t\in\mathbb N$t$,$t$t\in\mathbb Q$t$,$t$t\notin\mathbb R$t$]),

    ('propiedades_reales','propiedad_conmutativa',45,
      format($t$\begin{gathered}\text{Identifica la propiedad}\\ %s+x=x+%s,\ x=%s\end{gathered}$t$,a,a,b),
      $t$\text{Conmutativa}$t$,array[$t$\text{Asociativa}$t$,$t$\text{Distributiva}$t$,$t$\text{Elemento neutro}$t$]),
    ('propiedades_reales','propiedad_asociativa',50,
      format($t$\begin{gathered}\text{Identifica la propiedad}\\ (%s+%s)+x=%s+(%s+x)\end{gathered}$t$,a,b,a,b),
      $t$\text{Asociativa}$t$,array[$t$\text{Conmutativa}$t$,$t$\text{Distributiva}$t$,$t$\text{Elemento neutro}$t$]),
    ('propiedades_reales','propiedad_distributiva',50,
      format($t$\begin{gathered}\text{Identifica la propiedad}\\ %s(x+%s)=%sx+%s\end{gathered}$t$,a,b,a,a*b),
      $t$\text{Distributiva}$t$,array[$t$\text{Conmutativa}$t$,$t$\text{Asociativa}$t$,$t$\text{Inverso aditivo}$t$]),
    ('propiedades_reales','propiedad_neutro',45,
      format($t$\begin{gathered}\text{Identifica la propiedad}\\ (%sx+%s)+0=%sx+%s\end{gathered}$t$,a,b,a,b),
      $t$\text{Elemento neutro aditivo}$t$,array[$t$\text{Inverso aditivo}$t$,$t$\text{Distributiva}$t$,$t$\text{Conmutativa}$t$]),

    ('propiedades_reales','propiedad_inverso',65,
      format($t$\begin{gathered}\text{Identifica la propiedad}\\ (%sx+%s)+[-(%sx+%s)]=0\end{gathered}$t$,a,b,a,b),
      $t$\text{Inverso aditivo}$t$,array[$t$\text{Elemento neutro aditivo}$t$,$t$\text{Distributiva}$t$,$t$\text{Conmutativa}$t$]),

    ('areas_sombreadas','marco_rectangular',65,
      format($t$\begin{gathered}\text{Rectángulo exterior: }(x+%s)\times(x+%s)\\ \text{Cuadrado interior: lado }x>0\\ \text{¿Cuál es el área sombreada?}\end{gathered}$t$,a,b),
      format('%sx+%s',a+b,a*b),array[format('x^2+%sx+%s',a+b,a*b),format('%s',a*b),format('%sx',a+b)]),
    ('areas_sombreadas','marco_evaluado',95,
      format($t$\begin{gathered}\text{Rectángulo exterior: }(x+%s)\times(x+2)\\
        \text{Cuadrado interior: lado }x\\ \text{Halla el área sombreada si }x=%s.\end{gathered}$t$,a,b),
      ((b+a)*(b+2)-b*b)::text,null),

    ('ecuaciones','ecuacion_lineal',50,
      format($t$\text{Resuelve }%sx+%s=%s$t$,a,b,a*(b-4)+b),(b-4)::text,null),
    ('ecuaciones','ecuacion_cuadratica_factorizada',65,
      format($t$\text{Elige las dos raíces de }(x+%s)(x-%s)=0$t$,a,b),format($t$\{-%s,%s\}$t$,a,b),
      array[format($t$\{%s,%s\}$t$,a,b),format($t$\{-%s,-%s\}$t$,a,b),format($t$\{%s,-%s\}$t$,a+1,b)]),
    ('ecuaciones','ecuacion_cuadratica',95,
      format($t$\text{Elige las dos raíces de }x^2-%sx+%s=0$t$,2*a+b,a*(a+b)),
      format($t$\{%s,%s\}$t$,a,a+b),
      array[format($t$\{-%s,-%s\}$t$,a,a+b),format($t$\{%s,-%s\}$t$,a,a+b),format($t$\{%s,%s\}$t$,a,b+a+1)]),

    ('inecuaciones','inecuacion_lineal',60,
      format($t$\text{Resuelve }-%sx+%s<%s$t$,a,b,b-a*(b-4)),
      format('x>%s',b-4),array[format('x<%s',b-4),format($t$x\ge%s$t$,b-4),format($t$x\le%s$t$,b-4)]),
    ('inecuaciones','inecuacion_cuadratica_cuadrado',70,
      format($t$\text{Resuelve }(x-%s)^2<%s.$t$,a,b*b),format('(%s,%s)',a-b,a+b),
      array[format('[%s,%s]',a-b,a+b),format('(%s,%s)',a-b,a+b+1),format($t$(-\infty,%s)$t$,a+b)]),
    ('inecuaciones','inecuacion_cuadratica',120,
      format($t$\text{Resuelve }(x-%s)(x-%s)\ge0$t$,a,a+b),
      format($t$(-\infty,%s]\cup[%s,\infty)$t$,a,a+b),
      array[format('[%s,%s]',a,a+b),format($t$(-\infty,%s)\cup(%s,\infty)$t$,a,a+b),$t$\mathbb R$t$]),

    -- 6.º de preparatoria
    ('evaluacion_funciones','evaluacion_cuadratica',50,
      format($t$\text{Si }f(x)=x^2+%sx+%s,\ \text{calcula }f(2).$t$,a,b),(4+2*a+b)::text,null),
    ('evaluacion_funciones','evaluacion_negativa',60,
      format($t$\text{Si }f(x)=%sx-3,\ \text{calcula }f(-%s).$t$,a,b),(-a*b-3)::text,null),
    ('evaluacion_funciones','evaluacion_por_tramos',95,
      format($t$\begin{gathered}
        f(x)=\begin{cases}%sx+%s,&x<0\\x^2,&x\ge0\end{cases}\\ \text{Calcula }f(-2)+f(2).
      \end{gathered}$t$,a,b),(b-2*a+4)::text,null),

    ('composicion_funciones','composicion_numerica',60,
      format($t$\begin{gathered} f(x)=%sx+1,\quad g(x)=x+%s\\
        \text{Calcula }(f\circ g)(2).\end{gathered}$t$,a,b),(a*(b+2)+1)::text,null),
    ('composicion_funciones','composicion_algebraica',95,
      format($t$\begin{gathered} f(x)=x^2+%s,\quad g(x)=x+%s\\
        \text{Elige la expresión de }(f\circ g)(x).\end{gathered}$t$,a,b),
      format('(x+%s)^2+%s',b,a),
      array[format('x^2+%s',a+b),format('(x+%s)^2-%s',b,a),format('(x+%s)^2+%s',b+1,a)]),

    ('dominio_y_rango','dominio_radical',55,
      format($t$\text{Halla el dominio de }f(x)=%s\sqrt{x-%s}.$t$,b,a),
      format($t$[%s,\infty)$t$,a),
      array[format($t$(%s,\infty)$t$,a),format($t$(-\infty,%s]$t$,a),format($t$[-%s,\infty)$t$,a)]),
    ('dominio_y_rango','dominio_racional',60,
      format($t$\text{Halla el dominio de }f(x)=\frac{%s}{x+%s}.$t$,b,a),
      format($t$\mathbb R\setminus\{-%s\}$t$,a),
      array[format($t$\mathbb R\setminus\{%s\}$t$,a),format($t$(-%s,\infty)$t$,a),$t$\mathbb R$t$]),
    ('dominio_y_rango','rango_radical',65,
      format($t$\text{Halla el rango de }f(x)=\sqrt{x-%s}+%s.$t$,a,b),format($t$[%s,\infty)$t$,b),
      array[format($t$(%s,\infty)$t$,b),format($t$(-\infty,%s]$t$,b),format($t$[-%s,\infty)$t$,b)]),
    ('dominio_y_rango','rango_parabola',90,
      format($t$\text{Halla el rango de }f(x)=%s-%sx^2,\quad x\in\mathbb R.$t$,b,a),
      format($t$(-\infty,%s]$t$,b),
      array[format($t$[%s,\infty)$t$,b),format($t$(-\infty,%s)$t$,b),$t$\mathbb R$t$]),

    ('clasificacion_grafica','raiz_inyectiva',65,
      format($t$\begin{gathered} f(x)=%s\sqrt{x}+%s\\ f:[0,\infty)\to\mathbb R\\
        \text{Clasifica la función.}\end{gathered}$t$,a,b),
      $t$\text{Solo inyectiva}$t$,array[$t$\text{Solo suprayectiva}$t$,$t$\text{Biyectiva}$t$,$t$\text{Ninguna}$t$]),
    ('clasificacion_grafica','parabola_suprayectiva',75,
      format($t$\begin{gathered} f(x)=%sx^2+%s\\ f:\mathbb R\to[%s,\infty)\\
        \text{Clasifica la función.}\end{gathered}$t$,a,b,b),
      $t$\text{Solo suprayectiva}$t$,array[$t$\text{Solo inyectiva}$t$,$t$\text{Biyectiva}$t$,$t$\text{Ninguna}$t$]),
    ('clasificacion_grafica','recta_biyectiva',60,
      format($t$\begin{gathered} f(x)=%sx+%s\\ f:\mathbb R\to\mathbb R\\
        \text{Clasifica la función.}\end{gathered}$t$,a,b),
      $t$\text{Biyectiva}$t$,array[$t$\text{Solo inyectiva}$t$,$t$\text{Solo suprayectiva}$t$,$t$\text{Ninguna}$t$]),
    ('clasificacion_grafica','grafica_par',55,
      format($t$\text{¿Qué paridad tiene }f(x)=%sx^2+%s\text{ en }\mathbb R\text{?}$t$,a,b),
      $t$\text{Par}$t$,array[$t$\text{Impar}$t$,$t$\text{Ni par ni impar}$t$]),
    ('clasificacion_grafica','grafica_impar',65,
      format($t$\text{¿Qué paridad tiene }f(x)=%sx^3+%sx\text{ en }\mathbb R\text{?}$t$,a,b),
      $t$\text{Impar}$t$,array[$t$\text{Par}$t$,$t$\text{Ni par ni impar}$t$]),
    ('clasificacion_grafica','grafica_sin_paridad',65,
      format($t$\text{¿Qué paridad tiene }f(x)=%sx+%s\text{ en }\mathbb R\text{?}$t$,a,b),
      $t$\text{Ni par ni impar}$t$,array[$t$\text{Par}$t$,$t$\text{Impar}$t$]),
    ('clasificacion_grafica','grafica_par_suprayectiva',95,
      format($t$\begin{gathered} f(x)=%sx^2+%s\\ f:\mathbb R\to[%s,\infty)\\
        \text{Elige la afirmación verdadera.}\end{gathered}$t$,a,b,b),
      $t$\text{Es par y suprayectiva}$t$,
      array[$t$\text{Es par e inyectiva}$t$,$t$\text{Es impar y suprayectiva}$t$,$t$\text{Es impar y biyectiva}$t$]),

    ('limites_evaluacion','limite_polinomico',45,
      format($t$\text{Calcula }\lim_{x\to%s}(x^2+%sx+1).$t$,b,a),(b*b+a*b+1)::text,null),
    ('limites_evaluacion','limite_radical',60,
      format($t$\text{Calcula }\lim_{x\to-%s}\sqrt{x+%s}.$t$,b,a*a+b),a::text,null),
    ('limites_evaluacion','limite_racional_directo',90,
      format($t$\text{Calcula }\lim_{x\to1}\frac{%sx+1}{x+%s}.$t$,a,b),
      format($t$\frac{%s}{%s}$t$,a+1,b+1),
      array[format($t$\frac{%s}{%s}$t$,a,b+1),format($t$\frac{%s}{%s}$t$,a+1,b),$t$\text{No existe}$t$]),

    ('limites_indeterminados','limite_por_factorizacion',70,
      format($t$\text{Calcula }\lim_{x\to%s}\frac{%s(x^2-%s)}{x-%s}.$t$,a,b,a*a,a),(2*a*b)::text,null),
    ('limites_indeterminados','limite_por_racionalizacion',110,
      format($t$\text{Calcula }\lim_{x\to%s}\frac{\sqrt{x-%s+%s}-%s}{x-%s}.$t$,b,b,a*a,a,b),
      format($t$\frac{1}{%s}$t$,2*a),
      array[format($t$\frac{1}{%s}$t$,a),format($t$-\frac{1}{%s}$t$,2*a),'0']),
    ('limites_indeterminados','limite_racionalizacion_raiz',80,
      format($t$\text{Calcula }\lim_{x\to%s}\frac{x-%s}{\sqrt{x-%s+%s}-%s}.$t$,b,b,b,a*a,a),
      (2*a)::text,null),

    ('limites_infinito','limite_grados_iguales',60,
      format($t$\text{Calcula }\lim_{x\to\infty}\frac{%sx^2+1}{%sx^2+2}.$t$,a,b),
      format($t$\frac{%s}{%s}$t$,a,b),
      array[format($t$\frac{%s}{%s}$t$,a,b+1),format($t$\frac{%s}{%s}$t$,a+1,b),$t$\infty$t$]),
    ('limites_infinito','limite_mayor_grado_denominador',55,
      format($t$\text{Calcula }\lim_{x\to-\infty}\frac{%sx+%s}{x^2+1}.$t$,a,b),
      '0',array[$t$-\infty$t$,$t$\infty$t$,a::text]),
    ('limites_infinito','limite_mayor_grado_numerador',95,
      format($t$\text{Calcula }\lim_{x\to-\infty}\frac{%sx^3+1}{%sx^2+1}.$t$,a,b),
      $t$-\infty$t$,array[$t$\infty$t$,'0',format($t$\frac{%s}{%s}$t$,a,b)]),

    ('continuidad','continuidad_valor_en_punto',55,
      format($t$\begin{gathered}
        f(x)=\begin{cases}%sx+%s,&x\ne2\\k,&x=2\end{cases}\\
        \text{Halla }k\text{ para que }f\text{ sea continua en }x=2.
      \end{gathered}$t$,a,b),(2*a+b)::text,null),
    ('continuidad','continuidad_igualacion_tramos',100,
      format($t$\begin{gathered}
        f(x)=\begin{cases}kx+%s,&x<1\\%sx+1,&x\ge1\end{cases}\\
        \text{Halla }k\text{ para que }f\text{ sea continua en }x=1.
      \end{gathered}$t$,b,a),(a+1-b)::text,null),

    ('derivada','derivada_en_punto',55,
      format($t$\text{Si }f(x)=x^2+%sx,\ \text{calcula }f'(%s).$t$,a,b),(2*b+a)::text,null),
    ('derivada','derivada_polinomio',65,
      format($t$\text{Deriva }f(x)=%sx^3+%sx+2.$t$,a,b),
      format('%sx^2+%s',3*a,b),
      array[format('%sx^2+%s',a,b),format('%sx^3+%s',3*a,b),format('%sx^2+%s',3*a,b+2)]),
    ('derivada','pendiente_de_tangente',65,
      format($t$\begin{gathered} f(x)=%sx^2+x\\
        \text{Halla la pendiente de la recta tangente en }x=%s.\end{gathered}$t$,a,b),(2*a*b+1)::text,null),
    ('derivada','regla_producto',105,
      format($t$\begin{gathered} f(x)=(x+%s)(x^2+%s)\\ \text{Calcula }f'(1).\end{gathered}$t$,a,b),(3+2*a+b)::text,null),
    ('derivada','regla_cadena',100,
      format($t$\text{Deriva }f(x)=(%sx+%s)^3.$t$,a,b),
      format('%s(%sx+%s)^2',3*a,a,b),
      array[format('3(%sx+%s)^2',a,b),format('%s(%sx+%s)^3',3*a,a,b),format('%s(%sx+%s)',3*a,a,b)]),

    ('puntos_criticos','punto_critico_parabola',60,
      format($t$\text{Halla la coordenada }x\text{ del punto crítico de }f(x)=%s(x-%s)^2.$t$,a,b),b::text,null),
    ('puntos_criticos','punto_critico_valor_absoluto',75,
      format($t$\begin{gathered} f(x)=\lvert %sx-%s\rvert\\
        \text{¿Para qué }x\text{ no existe }f'(x)\text{?}\end{gathered}$t$,a,a*b),b::text,null),
    ('puntos_criticos','puntos_criticos_cubica',115,
      format($t$\begin{gathered} f(x)=2x^3-%sx^2+%sx\\
        \text{¿En qué valores de }x\text{ tiene puntos críticos?}\end{gathered}$t$,3*(2*a+b),6*a*(a+b)),
      format($t$\{%s,%s\}$t$,a,a+b),
      array[format($t$\{-%s,-%s\}$t$,a,a+b),format($t$\{%s,-%s\}$t$,a,a+b),format($t$\{%s,%s\}$t$,a,a+b+1)])
  ) as q(topic, subtopic, seconds, prompt, answer, distractors);
$variants$;


create function math_duel.build_topic_bank(p_topics jsonb, p_count integer)
returns jsonb
language plpgsql volatile security invoker set search_path = ''
as $bank$
declare
  fourth_topics constant text[] := array[
    'factorizacion','productos_notables','operaciones_polinomios','fracciones_algebraicas',
    'extraccion_raices','lenguaje_algebraico','leyes_exponentes','notacion_cientifica',
    'conjuntos_numericos','propiedades_reales','areas_sombreadas','ecuaciones','inecuaciones'
  ];
  sixth_topics constant text[] := array[
    'evaluacion_funciones','composicion_funciones','dominio_y_rango','clasificacion_grafica',
    'limites_evaluacion','limites_indeterminados','limites_infinito','continuidad','derivada','puntos_criticos'
  ];
  selected text[];
  rounds integer;
  bank jsonb;
begin
  if p_count is null or p_count not between 2 and 60 then
    raise exception 'Escribe entre 2 y 60 participantes';
  end if;
  if jsonb_typeof(p_topics) is distinct from 'array' then
    raise exception 'Selecciona al menos un tema';
  end if;

  select array_agg(distinct item) into selected from jsonb_array_elements_text(p_topics) as item;
  if selected is null then raise exception 'Selecciona al menos un tema'; end if;
  if array_position(selected, null) is not null or not selected <@ (fourth_topics || sixth_topics) then
    raise exception 'La selección contiene un tema desconocido';
  end if;

  rounds := p_count - (1 - p_count % 2);
  with variants as materialized (
    select distinct on (topic, prompt) *
    from math_duel.school_topic_variants()
    where topic = any(selected)
    order by topic, prompt, subtopic
  ),
  topics as (
    select topic, bool_or(seconds >= 90) as has_challenge,
      row_number() over (order by random()) as slot
    from variants group by topic
  ),
  schedule as (
    select n, topic,
      row_number() over (
        partition by (n-1)/5 order by has_challenge desc, random()
      ) = 1 and has_challenge and (n-1)/5 < rounds/5 as challenge
    from generate_series(1, rounds) as n
    join topics on topics.slot = (n-1) % cardinality(selected) + 1
  ),
  slots as (
    select *, row_number() over (partition by topic, challenge order by n) as position
    from schedule
  ),
  families as (
    select *, row_number() over (
      partition by topic, subtopic, seconds >= 90 order by random()
    ) as family_position
    from variants
  ),
  questions as (
    select *, row_number() over (
      partition by topic, seconds >= 90 order by family_position, random()
    ) as position
    from families
  )
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'question_id', format('escolar_%s_%s', q.subtopic, md5(q.prompt)),
    'version', 1,
    'grade', case when q.topic = any(fourth_topics) then 4 else 6 end,
    'topic', q.topic,
    'subtopic', q.subtopic,
    'difficulty', case when slot.challenge then 'reto' else 'base' end,
    'skills', jsonb_build_array(q.subtopic),
    'type', case when q.distractors is null then 'integer' else 'choice' end,
    'prompt', q.prompt,
    'seconds', q.seconds,
    'answer', case when q.distractors is null then to_jsonb(q.answer::integer) else to_jsonb(q.answer) end,
    'options', (
      select jsonb_agg(option order by random())
      from unnest(case when q.distractors is not null then array_prepend(q.answer, q.distractors) end) as option
    ),
    'diagram', q.diagram
  )) order by slot.n) into bank
  from slots as slot
  join questions as q on q.topic = slot.topic
    and (q.seconds >= 90) = slot.challenge and q.position = slot.position;

  if coalesce(jsonb_array_length(bank), 0) <> rounds then
    raise exception 'El banco no tiene suficientes reactivos para estos temas';
  end if;
  return bank;
end
$bank$;

revoke execute on function math_duel.school_topic_variants() from public, anon, authenticated;
revoke execute on function math_duel.build_topic_bank(jsonb, integer) from public, anon, authenticated;

create or replace function public.md_create_tournament(
  p_setup uuid, p_title text, p_names text[], p_source text, p_request uuid,
  p_bank jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $body$
declare
  request_key bytea;
  result jsonb;
begin
  if not exists (select 1 from math_duel.setup_secret where token = p_setup) then
    raise exception 'Clave docente inválida';
  end if;
  if p_request is null then
    raise exception 'Falta el identificador de creación';
  end if;

  -- El hash vincula la solicitud a la clave docente sin guardar otra copia de esa clave.
  request_key := sha256(convert_to(p_setup::text || ':' || p_request::text, 'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended(encode(request_key, 'hex'), 0));
  select jsonb_build_object('id', id, 'admin', admin) into result
  from math_duel.games where creation_request = request_key;
  if found then return result; end if;

  case p_source
    when 'topics' then
      result := public.md_create_secure(p_setup, p_title, p_names, math_duel.build_topic_bank(p_bank, cardinality(p_names)));
    when 'algebra' then result := public.md_create_algebra_calculus(p_setup, p_title, p_names);
    when 'curriculum' then result := public.md_create_curriculum(p_setup, p_title, p_names);
    when 'practice' then result := public.md_create_demo(p_setup, p_title, p_names);
    when 'custom' then
      if p_bank is null then raise exception 'Falta el banco de ejercicios'; end if;
      result := public.md_create_secure(p_setup, p_title, p_names, p_bank);
    else raise exception 'Banco de ejercicios desconocido';
  end case;

  update math_duel.games set creation_request = request_key where id = (result->>'id')::uuid;
  return result;
end
$body$;
