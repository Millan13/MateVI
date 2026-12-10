export const integerPattern = /^[+-]?[0-9]{1,12}$/;

export function readBank(json, count) {
  const bank = JSON.parse(json);
  const rounds = count % 2 === 0 ? count - 1 : count;
  if (!Array.isArray(bank) || bank.length < rounds) {
    throw new Error(`El banco debe tener al menos ${rounds} ejercicios.`);
  }

  return bank.map((question, index) => {
    const invalid = (reason) => {
      throw new Error(`Ejercicio ${index + 1}: ${reason}.`);
    };
    if (!question || typeof question.prompt !== "string" || !question.prompt.trim()) {
      invalid("falta el enunciado");
    }
    if (!Number.isInteger(question.seconds) || question.seconds < 1 || question.seconds > 3600) {
      invalid("indica entre 1 y 3600 segundos");
    }
    if (question.type === "integer") {
      if (!["number", "string"].includes(typeof question.answer) ||
          !integerPattern.test(String(question.answer))) {
        invalid("la respuesta debe ser un entero de hasta 12 dígitos");
      }
    } else if (question.type === "choice") {
      const options = question.options;
      if (!Array.isArray(options) || options.length < 2 ||
          options.some((option) => typeof option !== "string" || !option.trim() || option !== option.trim()) ||
          new Set(options).size !== options.length || !options.includes(question.answer)) {
        invalid("usa opciones de texto distintas y copia una de ellas en answer");
      }
    } else {
      invalid("usa el tipo integer o choice");
    }

    // El servidor devuelve las propiedades de la pregunta salvo answer.
    const { type, prompt, seconds, answer, options, question_id, version, subject, topic, subtopic, difficulty, skills } = question;
    return { type, prompt, seconds, answer, options: type === "choice" ? options : undefined,
      question_id, version, subject, topic, subtopic, difficulty, skills };
  });
}
