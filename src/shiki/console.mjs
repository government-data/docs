// A terminal session for the guide's examples (```console): the line after
// `$ ` coloured as a command: the program, its arguments and its options
// (Expressive Code does not load an embedded grammar, so this one stands
// alone); the output plain but for a few markers the agent prints (PASS,
// FAIL, error:, "… done", links). Shiki's own shellsession grammar leaves
// every line one colour. The markers' scopes have colours that read in both
// of Starlight's themes (night-owl, dark and light).
export default {
  name: "console",
  scopeName: "text.shell-session.guide",
  patterns: [
    {
      begin: "^(\\$)(?= )",
      beginCaptures: { 1: { name: "comment.prompt.shell-session" } },
      end: "$",
      patterns: [
        { match: "(?<=\\s)(sudo|qd|systemctl|journalctl)(?=\\s|$)", name: "keyword.command.shell" },
        { match: "(?<=\\s)--?[A-Za-z][\\w-]*", name: "constant.numeric.option.shell" },
        { match: "\\S+", name: "string.unquoted.argument.shell" },
      ],
    },
    { match: "^PASS\\b", name: "support.function.pass" },
    { match: "(?<=: )done$", name: "support.function.done" },
    { match: "^(FAIL\\b|error:)", name: "constant.numeric.fail" },
    { match: "https?://\\S+", name: "string.link" },
  ],
};
