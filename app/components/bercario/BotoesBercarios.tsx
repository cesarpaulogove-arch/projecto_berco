
"use client";

import { useEffect, useRef, useState } from "react";

import {
  Baby,
  Power,
  Wifi,
  WifiOff,
  Loader2,
  Lock,
  Unlock,
  DoorOpen,
  DoorClosed,
} from "lucide-react";

type BotoesBercariosProps = {
  online: boolean;
  enviarComando: (comando: string) => Promise<boolean>;

  // true = fechada | false = aberta | null = sem leitura
  porta1Fechada: boolean | null;
  porta2Fechada: boolean | null;
};

type EstadoBercario = {
  autorizado: boolean;
  processando: boolean;
  aAguardarFecho: boolean;
  portaFoiAberta: boolean;
  enviandoOff: boolean;
};

const estadoInicial: EstadoBercario = {
  autorizado: false,
  processando: false,
  aAguardarFecho: false,
  portaFoiAberta: false,
  enviandoOff: false,
};

export default function BotoesBercarios({
  online,
  enviarComando,
  porta1Fechada,
  porta2Fechada,
}: BotoesBercariosProps) {
  const [bercario1, setBercario1] =
    useState<EstadoBercario>({ ...estadoInicial });

  const [bercario2, setBercario2] =
    useState<EstadoBercario>({ ...estadoInicial });

  const [mensagem, setMensagem] = useState("");

  // Referências para impedir comandos duplicados
  const processamentoRef = useRef({
    1: false,
    2: false,
  });

  const offRef = useRef({
    1: false,
    2: false,
  });

  const actualizarBercario = (
    numero: 1 | 2,
    actualizacao: Partial<EstadoBercario>
  ) => {
    const actualizar = (estado: EstadoBercario) => ({
      ...estado,
      ...actualizacao,
    });

    if (numero === 1) {
      setBercario1((estado) => actualizar(estado));
    } else {
      setBercario2((estado) => actualizar(estado));
    }
  };

  // =====================================================
  // AUTORIZAR ABERTURA
  // =====================================================

  async function autorizarBercario(numero: 1 | 2) {
    if (!online) {
      setMensagem("Sem ligação MQTT. Comando não enviado.");
      return;
    }

    const estado = numero === 1 ? bercario1 : bercario2;

    const portaFechada =
      numero === 1 ? porta1Fechada : porta2Fechada;

    if (estado.autorizado || processamentoRef.current[numero]) {
      return;
    }

    if (portaFechada === null) {
      setMensagem(
        `Berçário ${numero}: sensor da porta sem leitura.`
      );
      return;
    }

    if (!portaFechada) {
      setMensagem(
        `Berçário ${numero}: a porta já está aberta.`
      );
      return;
    }

    processamentoRef.current[numero] = true;

    actualizarBercario(numero, {
      processando: true,
    });

    setMensagem("");

    try {
      const comando = `on${numero}`;

      const enviado = await enviarComando(comando);

      if (!enviado) {
        setMensagem(`Não foi possível enviar ${comando}.`);
        return;
      }

      actualizarBercario(numero, {
        autorizado: true,
        aAguardarFecho: true,
        portaFoiAberta: false,
      });

      setMensagem(
        `Berçário ${numero}: autorização enviada com sucesso.`
      );
    } catch (error) {
      console.error("Erro ao autorizar berçário:", error);

      setMensagem(
        `Berçário ${numero}: erro na comunicação MQTT.`
      );
    } finally {
      processamentoRef.current[numero] = false;

      actualizarBercario(numero, {
        processando: false,
      });
    }
  }

  // =====================================================
  // BERÇÁRIO 1: DETECTAR ABERTURA E FECHO
  // =====================================================

  useEffect(() => {
    if (!bercario1.aAguardarFecho || !online) return;

    if (porta1Fechada === null) return;

    // Primeiro, detectar a abertura real
    if (!porta1Fechada && !bercario1.portaFoiAberta) {
      actualizarBercario(1, {
        portaFoiAberta: true,
      });

      setMensagem("Berçário 1: porta aberta.");

      return;
    }

    // Depois, detectar o fecho
    if (
      porta1Fechada &&
      bercario1.portaFoiAberta &&
      !offRef.current[1]
    ) {
      offRef.current[1] = true;

      actualizarBercario(1, {
        enviandoOff: true,
      });

      let activo = true;

      async function reporEstado() {
        try {
          const enviado = await enviarComando("off1");

          if (!activo) return;

          if (!enviado) {
            setMensagem(
              "Berçário 1: falha ao enviar OFF1. Aguardar nova tentativa."
            );
            return;
          }

          setBercario1({ ...estadoInicial });

          setMensagem(
            "Berçário 1: porta fechada. Estado LOW."
          );
        } catch (error) {
          console.error("Erro ao enviar OFF1:", error);

          if (activo) {
            setMensagem("Berçário 1: erro ao repor o estado LOW.");
          }
        } finally {
          if (activo) {
            offRef.current[1] = false;

            setBercario1((estado) => ({
              ...estado,
              enviandoOff: false,
            }));
          }
        }
      }

      void reporEstado();

      return () => {
        activo = false;
      };
    }
  }, [
    bercario1.aAguardarFecho,
    bercario1.portaFoiAberta,
    online,
    porta1Fechada,
    enviarComando,
  ]);

  // =====================================================
  // BERÇÁRIO 2: DETECTAR ABERTURA E FECHO
  // =====================================================

  useEffect(() => {
    if (!bercario2.aAguardarFecho || !online) return;

    if (porta2Fechada === null) return;

    // Primeiro, detectar a abertura real
    if (!porta2Fechada && !bercario2.portaFoiAberta) {
      actualizarBercario(2, {
        portaFoiAberta: true,
      });

      setMensagem("Berçário 2: porta aberta.");

      return;
    }

    // Depois, detectar o fecho
    if (
      porta2Fechada &&
      bercario2.portaFoiAberta &&
      !offRef.current[2]
    ) {
      offRef.current[2] = true;

      actualizarBercario(2, {
        enviandoOff: true,
      });

      let activo = true;

      async function reporEstado() {
        try {
          const enviado = await enviarComando("off2");

          if (!activo) return;

          if (!enviado) {
            setMensagem(
              "Berçário 2: falha ao enviar OFF2. Aguardar nova tentativa."
            );
            return;
          }

          setBercario2({ ...estadoInicial });

          setMensagem(
            "Berçário 2: porta fechada. Estado LOW."
          );
        } catch (error) {
          console.error("Erro ao enviar OFF2:", error);

          if (activo) {
            setMensagem("Berçário 2: erro ao repor o estado LOW.");
          }
        } finally {
          if (activo) {
            offRef.current[2] = false;

            setBercario2((estado) => ({
              ...estado,
              enviandoOff: false,
            }));
          }
        }
      }

      void reporEstado();

      return () => {
        activo = false;
      };
    }
  }, [
    bercario2.aAguardarFecho,
    bercario2.portaFoiAberta,
    online,
    porta2Fechada,
    enviarComando,
  ]);

  // =====================================================
  // DADOS PARA APRESENTAÇÃO
  // =====================================================

  const bercarios = [
    {
      numero: 1 as const,
      nome: "Berçário 1",
      descricao: "Controlo da porta 1",
      estado: bercario1,
      portaFechada: porta1Fechada,
    },
    {
      numero: 2 as const,
      nome: "Berçário 2",
      descricao: "Controlo da porta 2",
      estado: bercario2,
      portaFechada: porta2Fechada,
    },
  ];

  // =====================================================
  // INTERFACE
  // =====================================================

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-cyan-500/10 p-3 text-cyan-400">
            <Power size={24} />
          </div>

          <div>
            <h3 className="font-semibold text-white">
              Controlo dos berçários
            </h3>

            <p className="mt-1 text-xs text-slate-400">
              Autorização momentânea de abertura das portas
            </p>
          </div>
        </div>

        <div
          className={`flex items-center gap-2 rounded-full border px-3 py-2 text-xs ${
            online
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
              : "border-red-500/30 bg-red-500/10 text-red-400"
          }`}
        >
          {online ? (
            <Wifi size={15} />
          ) : (
            <WifiOff size={15} />
          )}

          {online ? "MQTT conectado" : "MQTT desligado"}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {bercarios.map((bercario) => {
          const { estado } = bercario;

          const bloqueado =
            !online ||
            estado.processando ||
            estado.enviandoOff ||
            estado.autorizado ||
            bercario.portaFechada === null ||
            bercario.portaFechada === false;

          return (
            <div
              key={bercario.numero}
              className="rounded-xl border border-slate-700 bg-slate-950/60 p-4 sm:p-5"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`rounded-xl p-3 ${
                    estado.autorizado
                      ? "bg-emerald-500/10 text-emerald-400"
                      : "bg-slate-800 text-slate-400"
                  }`}
                >
                  <Baby size={24} />
                </div>

                <div>
                  <h4 className="font-semibold text-white">
                    {bercario.nome}
                  </h4>

                  <p className="mt-1 text-xs text-slate-500">
                    {bercario.descricao}
                  </p>
                </div>
              </div>

              <div className="my-5 flex items-center justify-between gap-2">
                <span className="text-sm text-slate-400">
                  Autorização
                </span>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    estado.autorizado
                      ? "bg-emerald-500/10 text-emerald-400"
                      : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {estado.autorizado ? "HIGH" : "LOW"}
                </span>
              </div>

              <div className="mb-4 flex items-center justify-between rounded-lg bg-slate-900 px-3 py-2">
                <span className="text-xs text-slate-400">
                  Porta
                </span>

                <span className="flex items-center gap-2 text-xs font-medium">
                  {bercario.portaFechada === null ? (
                    <span className="text-amber-400">
                      Sem leitura
                    </span>
                  ) : bercario.portaFechada ? (
                    <>
                      <DoorClosed
                        size={15}
                        className="text-emerald-400"
                      />
                      <span className="text-emerald-400">
                        Fechada
                      </span>
                    </>
                  ) : (
                    <>
                      <DoorOpen
                        size={15}
                        className="text-amber-400"
                      />
                      <span className="text-amber-400">
                        Aberta
                      </span>
                    </>
                  )}
                </span>
              </div>

              <button
                type="button"
                disabled={bloqueado}
                onClick={() =>
                  autorizarBercario(bercario.numero)
                }
                className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  estado.autorizado
                    ? "bg-emerald-500/10 text-emerald-400"
                    : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                }`}
              >
                {estado.processando || estado.enviandoOff ? (
                  <Loader2
                    size={19}
                    className="animate-spin"
                  />
                ) : estado.autorizado ? (
                  <Unlock size={19} />
                ) : (
                  <Lock size={19} />
                )}

                {estado.processando
                  ? "A enviar..."
                  : estado.enviandoOff
                    ? "A repor LOW..."
                    : estado.autorizado
                      ? "AUTORIZAÇÃO ACTIVA"
                      : "AUTORIZAR ABERTURA"}
              </button>

              <p className="mt-3 text-center text-xs text-slate-500">
                {estado.autorizado
                  ? estado.portaFoiAberta
                    ? "A aguardar fecho da porta"
                    : "A aguardar abertura da porta"
                  : `Comando: on${bercario.numero}`}
              </p>
            </div>
          );
        })}
      </div>

      {mensagem && (
        <div className="mt-4 rounded-xl border border-slate-700 bg-slate-950 p-3 text-center text-xs text-slate-300">
          {mensagem}
        </div>
      )}
    </section>
  );
}
