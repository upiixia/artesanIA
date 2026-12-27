/** Un error de negocio con código estable y el estado HTTP que le toca. El mensaje está en español y dice qué hacer. */
export class ErrorProceso extends Error {
  constructor(
    readonly codigo: string,
    readonly estado: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorProceso";
  }
}
