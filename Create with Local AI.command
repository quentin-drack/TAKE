#!/bin/zsh
cd -- "${0:A:h}" || exit 1
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
echo "TAKE · Create a local shot"
echo "1   LM Studio    2   Ollama    Enter   Cancel"
read -r "choice?Engine > "
case "$choice" in
  1) base=http://127.0.0.1:1234/v1; defaultModel=qwen3-0.6b;;
  2) base=http://127.0.0.1:11434/v1; defaultModel=qwen3:0.6b;;
  *) exit 0;;
esac
read -r "model?Model [$defaultModel] > "
echo "Example  A yellow car in Tokyo, side tracking shot, 5 seconds."
read -r "brief?Describe the shot or press Enter to cancel > "
[[ -n "$brief" ]] || exit 0
exec node mcp/local.cjs --model "${model:-$defaultModel}" --base "$base" --review --open -- "$brief"
